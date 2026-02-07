const mqtt = require('mqtt');
const mesh = require('..');

const MQTT_BROKER = process.env.MESH_MQTT_BROKER || 'mqtt://mqtt.meshtastic.org:1883';
const MQTT_USERNAME = process.env.MESH_MQTT_USERNAME || 'meshdev';
const MQTT_PASSWORD = process.env.MESH_MQTT_PASSWORD || 'large4cats';
const TOPIC = process.env.MESH_TOPIC || 'msh/US/CA/#';
const FILTER_LONGFAST = false;
const LOG_ENCRYPTED = true; // /e topics
const LOG_JSON = true; // /json topics

const client = mqtt.connect(MQTT_BROKER, {
    username: MQTT_USERNAME,
    password: MQTT_PASSWORD,
    clientId: `mq_${Math.random().toString(16).slice(2, 8)}`
});

client.on('connect', () => {
    console.log(`🚀 Monitoring ${TOPIC}`);
    client.subscribe(TOPIC);
});

client.on('message', (topic, message) => {
    const isJson = topic.includes('/json/') || message.toString().startsWith('{');
    const isEncrypted = topic.includes('/e/');

    if (isJson) {
        if (!LOG_JSON) return;
        try {
            const json = JSON.parse(message.toString());
            console.log(`[JSON] ${topic} =>`, json);
        } catch {
            // ignore invalid JSON
        }
        return;
    }

    if (!isEncrypted || !LOG_ENCRYPTED) return;
    if (FILTER_LONGFAST && !topic.includes('LongFast')) return;

    try {
        let packet;
        try {
            packet = mesh.ServiceEnvelope.decode(message).packet;
        } catch {
            packet = mesh.MeshPacket.decode(message);
        }

        let decodedData;
        const senderHex = mesh.toHexId(packet.from);
        const channel = mesh.getChannel(topic);

        if (packet.decoded) {
            decodedData = packet.decoded;
        } else if (packet.encrypted) {
            decodedData = mesh.decrypt(packet.encrypted, packet.id, packet.from);
        }

        if (decodedData) {
            const result = mesh.decodePayload(decodedData.portnum, decodedData.payload);
            console.log(`[${channel}] ${senderHex} =>`, result);
        }

    } catch (e) {
        // Silently catch malformed packets
    }
});