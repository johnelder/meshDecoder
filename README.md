# meshdecoder

Meshtastic mesh packet decode helpers for MQTT. Includes protobuf schema, decryption, and payload decoding utilities.

## Install

```bash
npm install meshdecoder
```

## Usage

```js
const mesh = require('meshdecoder');

// Decode a MeshPacket (encrypted or decoded)
const packet = mesh.MeshPacket.decode(buffer);
let data = packet.decoded;

if (!data && packet.encrypted) {
  data = mesh.decrypt(packet.encrypted, packet.id, packet.from);
}

if (data) {
  const result = mesh.decodePayload(data.portnum, data.payload);
  console.log(result);
}
```

### Class access

```js
const { MeshtasticUtils } = require('meshdecoder');
const mesh = new MeshtasticUtils();
```

## API

### `toHexId(decimalId)`

Converts a decimal node ID to Meshtastic hex ID format (e.g. `1136113140` → `!43b79bf4`).

### `getChannel(topic)`

Parses an MQTT topic and returns the channel name if present, otherwise `Unknown`.

### `decrypt(encrypted, id, from, keyBase64 = 'AQ==')`

Decrypts a Meshtastic packet payload and returns a decoded `Data` protobuf message. Uses the default 128‑bit key if `keyBase64` is not provided.

### `decodePayload(portnum, payload)`

Decodes payloads based on `portnum` and returns a normalized object with `type` and data fields. Supports text, position, user, telemetry, and unknown payloads.

### Protobuf types

Exposes protobuf types for advanced use: `ServiceEnvelope`, `MeshPacket`, `DataProto`, `PositionProto`, `UserProto`, `TelemetryProto`.

## Examples

See [examples/mqtt-example.js](examples/mqtt-example.js) for an MQTT monitor example.

## License

MIT
