import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart' hide Transaction;
import 'package:firebase_database/firebase_database.dart';

import '../domain/fix.dart';
import '../domain/safety_monitor.dart';
import '../domain/trip_plan.dart';

class TripStart {
  const TripStart({
    required this.tripId,
    required this.busId,
    required this.routeId,
    required this.driverUid,
    required this.date,
    required this.direction,
  });

  final String tripId;
  final String busId;
  final String routeId;
  final String driverUid;
  final String date;
  final TripDirection direction;
}

abstract interface class TripRepository {
  /// Creates `trips/{tripId}`, or marks it running again when the driver
  /// restarts the same trip. Needs a connection.
  Future<void> startTrip(TripStart start);

  /// The writes below may be queued while offline, so callers do not wait
  /// for them to reach the server.
  Future<void> endTrip(String tripId);

  /// Overwrites `live/{busId}`. Only the latest point is kept.
  Future<void> publishPosition({required String busId, required String tripId, required Fix fix});

  /// Arranges for `live/{busId}` to show `offline` if the phone drops off
  /// the network. Must be repeated after every reconnect, and only once a
  /// position has been written.
  Future<void> armDisconnect(String busId);

  Future<void> markLiveEnded({required String busId, required String tripId});

  Future<void> recordStopArrival({required String tripId, required String stopId, required DateTime at});

  /// Whether the phone can reach the Realtime Database right now.
  Stream<bool> connection();

  /// Running late or Breakdown. A Cloud Function tells the route's riders.
  Future<void> reportIssue({required String tripId, required TripIssue issue});

  /// The office's speed limit for buses (`settings/safety`), in km/h.
  Future<int> speedLimitKmh();

  /// Overspeeding or leaving the route. A Cloud Function alerts the office.
  Future<void> recordSafetyEvent({required String tripId, required SafetyEvent event});
}

/// Used until the office sets one, and if it cannot be read.
const defaultSpeedLimitKmh = 60;

enum TripIssue { late, breakdown }

class FirebaseTripRepository implements TripRepository {
  FirebaseTripRepository(this._db, this._rtdb);

  final FirebaseFirestore _db;
  final FirebaseDatabase _rtdb;

  DatabaseReference _live(String busId) => _rtdb.ref('live/$busId');

  @override
  Future<void> startTrip(TripStart start) async {
    final ref = _db.doc('trips/${start.tripId}');
    final existing = await ref.get();
    if (existing.exists) {
      await ref.update({'status': 'running', 'endedAt': null});
      return;
    }
    await ref.set({
      'busId': start.busId,
      'routeId': start.routeId,
      'driverId': start.driverUid,
      'date': start.date,
      'direction': start.direction.name,
      'status': 'running',
      'startedAt': FieldValue.serverTimestamp(),
      'endedAt': null,
    });
  }

  @override
  Future<void> endTrip(String tripId) => _db
      .doc('trips/$tripId')
      .update({'status': 'ended', 'endedAt': FieldValue.serverTimestamp()});

  @override
  Future<void> publishPosition({required String busId, required String tripId, required Fix fix}) =>
      _live(busId).set({
        'lat': fix.lat,
        'lng': fix.lng,
        'speed': fix.speedMps,
        'heading': fix.heading,
        'accuracy': fix.accuracyM,
        // Server time, so "updated 20 seconds ago" is right on every phone
        // whatever its clock says.
        'updatedAt': ServerValue.timestamp,
        'tripId': tripId,
        'status': 'running',
      });

  @override
  Future<void> armDisconnect(String busId) =>
      _live(busId).onDisconnect().update({'status': 'offline'});

  @override
  Future<void> markLiveEnded({required String busId, required String tripId}) async {
    await _live(busId).onDisconnect().cancel();
    // A delayed disconnect cancellation may finish during another trip.
    final live = _live(busId);
    // Android can start a transaction with null when this write-only
    // client has no cached snapshot. Keep a listener attached through
    // commit so the first callback sees the current bus record.
    final snapshots = StreamIterator(live.onValue);
    try {
      if (!await snapshots.moveNext().timeout(const Duration(seconds: 15))) return;
      await live.runTransaction((value) {
        // A newer trip may have started while waiting for the snapshot.
        // Check again on every transaction retry.
        if (value is! Map || value['tripId'] != tripId || value['status'] == 'ended') {
          return Transaction.abort();
        }
        return Transaction.success({...value, 'status': 'ended', 'updatedAt': ServerValue.timestamp});
      }, applyLocally: false);
    } finally {
      await snapshots.cancel();
    }
  }

  @override
  Future<void> recordStopArrival({required String tripId, required String stopId, required DateTime at}) =>
      _db.doc('trips/$tripId/stopTimes/$stopId').set({
        'stopId': stopId,
        // When the bus was there, from the phone. recordedAt shows when the
        // server heard about it, which is later after a dead zone.
        'arrivedAt': Timestamp.fromDate(at),
        'recordedAt': FieldValue.serverTimestamp(),
      });

  @override
  Future<void> reportIssue({required String tripId, required TripIssue issue}) =>
      _db.collection('trips/$tripId/reports').add({'type': issue.name, 'createdAt': FieldValue.serverTimestamp()});

  @override
  Future<int> speedLimitKmh() async {
    final limit = (await _db.doc('settings/safety').get()).data()?['speedLimitKmh'];
    return limit is int && limit >= 20 && limit <= 120 ? limit : defaultSpeedLimitKmh;
  }

  @override
  Future<void> recordSafetyEvent({required String tripId, required SafetyEvent event}) =>
      _db.collection('trips/$tripId/events').add({
        'type': event.type.name,
        'lat': event.lat,
        'lng': event.lng,
        'speedKmh': ?event.speedKmh,
        'limitKmh': ?event.limitKmh,
        'distanceM': ?event.distanceM,
        'createdAt': FieldValue.serverTimestamp(),
      });

  @override
  Stream<bool> connection() =>
      _rtdb.ref('.info/connected').onValue.map((event) => event.snapshot.value == true);
}
