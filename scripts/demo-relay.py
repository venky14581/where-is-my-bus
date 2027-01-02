"""Loopback-only proxy for cutting active demo connections in cloud Android tests."""
import asyncio


async def forward(reader, writer):
    try:
        while chunk := await reader.read(65536):
            writer.write(chunk)
            await writer.drain()
    except ConnectionError:
        pass
    finally:
        writer.close()


async def bridge(reader, writer):
    port = writer.get_extra_info('sockname')[1] - 10000
    try:
        incoming, outgoing = await asyncio.open_connection('127.0.0.1', port)
    except ConnectionError:
        writer.close()
        return
    await asyncio.gather(forward(reader, outgoing), forward(incoming, writer))


async def main():
    servers = [await asyncio.start_server(bridge, '127.0.0.1', port + 10000)
               for port in (8080, 9000, 9099, 5001)]
    print('ready', flush=True)
    await asyncio.gather(*(server.serve_forever() for server in servers))


if __name__ == '__main__':
    asyncio.run(main())
