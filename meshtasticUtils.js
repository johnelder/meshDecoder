const crypto = require('crypto');
const protobuf = require('protobufjs');

const PROTO_SRC = `
syntax = "proto3";
package meshtastic;

message ServiceEnvelope { MeshPacket packet = 1; }
message MeshPacket {
  fixed32 from = 1;
  uint32 channel = 3;
  oneof payload_variant { Data decoded = 4; bytes encrypted = 5; }
  fixed32 id = 6;
}
message Data { uint32 portnum = 1; bytes payload = 2; bool want_response = 3; }
message Position { sfixed32 latitude_i = 1; sfixed32 longitude_i = 2; int32 altitude = 3; fixed32 time = 4; }
message User { string id = 1; string long_name = 2; string short_name = 3; bytes macaddr = 4; }
message Telemetry {
  float voltage = 1;
  float battery_level = 2;
  float temperature = 3;
  float relative_humidity = 4;
}
`;

class MeshtasticUtils {
    constructor() {
        this.root = protobuf.parse(PROTO_SRC).root;
        this.ServiceEnvelope = this.root.lookupType('meshtastic.ServiceEnvelope');
        this.MeshPacket = this.root.lookupType('meshtastic.MeshPacket');
        this.DataProto = this.root.lookupType('meshtastic.Data');
        this.PositionProto = this.root.lookupType('meshtastic.Position');
        this.UserProto = this.root.lookupType('meshtastic.User');
        this.TelemetryProto = this.root.lookupType('meshtastic.Telemetry');

        this.DEFAULT_KEY_128 = Buffer.alloc(16, 0);
        this.DEFAULT_KEY_128[0] = 0x01;
    }

    // Convert decimal ID (1136113140) to Hex (!43b79bf4)
    toHexId(decimalId) {
        return `!${(decimalId >>> 0).toString(16)}`;
    }

    // Get Channel Name from Topic
    getChannel(topic) {
        const parts = topic.split('/');
        const eIndex = parts.indexOf('e');
        return eIndex !== -1 ? parts[eIndex + 1] : 'Unknown';
    }

    // Main Decryption Logic
    decrypt(encrypted, id, from, keyBase64 = 'AQ==') {
        const nonce = Buffer.alloc(8);
        nonce.writeUInt32LE(id >>> 0, 0);
        nonce.writeUInt32LE(from >>> 0, 4);

        const isDefault = keyBase64 === 'AQ==';
        const key = isDefault ? this.DEFAULT_KEY_128 : Buffer.from(keyBase64, 'base64');
        const iv = Buffer.concat([nonce, Buffer.alloc(8, 0)]);
        const algo = isDefault ? 'aes-128-ctr' : 'aes-256-ctr';

        const decipher = crypto.createDecipheriv(algo, key, iv);
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
        return this.DataProto.decode(decrypted);
    }

    // Decode specific payloads based on portnum
    decodePayload(portnum, payload) {
        const buf = Buffer.from(payload);
        try {
            switch (portnum) {
                case 1: return { type: 'text', data: buf.toString('utf8') };
                case 3: 
                    const pos = this.PositionProto.decode(buf);
                    return { 
                        type: 'position', 
                        lat: pos.latitudeI / 1e7, 
                        lon: pos.longitudeI / 1e7, 
                        alt: pos.altitude 
                    };
                case 4:
                    const user = this.UserProto.decode(buf);
                    return { type: 'user', long: user.longName, short: user.shortName, id: user.id };
                case 5:
                    const tel = this.TelemetryProto.decode(buf);
                    return { type: 'telemetry', voltage: tel.voltage, batt: tel.battery_level };
                default:
                    return { type: 'unknown', port: portnum, hex: buf.toString('hex') };
            }
        } catch (e) {
            return { type: 'error', message: e.message };
        }
    }
}

const meshtasticUtils = new MeshtasticUtils();

module.exports = meshtasticUtils;
module.exports.MeshtasticUtils = MeshtasticUtils;
module.exports.meshtasticUtils = meshtasticUtils;