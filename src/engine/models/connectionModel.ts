export interface NetworkDelayInput {
  readonly distanceKm: number;
  readonly bandwidthMbps: number;
  readonly payloadBytes: number;
  readonly queueDelayMs: number;
  readonly processingDelayMs: number;
}

export interface NetworkDelayBreakdown {
  readonly propagationMs: number;
  readonly transmissionMs: number;
  readonly queueMs: number;
  readonly processingMs: number;
  readonly totalOneWayMs: number;
}

export type HandshakeProtocol = "tcp" | "udp" | "tls12" | "tls13";

export interface ProtocolMessageStep {
  readonly step: number;
  readonly from: "Client" | "Server";
  readonly to: "Client" | "Server";
  readonly packetLabel: string;
  readonly tcpStateClient: string;
  readonly tcpStateServer: string;
  readonly elapsedMs: number;
  readonly rttIndex: number;
  readonly lost?: boolean;
  readonly explanation: string;
}

export interface ConnectionLifecycleResult {
  readonly protocol: HandshakeProtocol;
  readonly handshakeRtts: number;
  readonly timeToFirstAppByteMs: number;
  readonly steps: ReadonlyArray<ProtocolMessageStep>;
}

/**
 * Models propagation (~200 km/ms in optical fiber), serialization (bits / bandwidth),
 * queue waiting, and endpoint processing delay.
 */
export function decomposeNetworkDelay(input: NetworkDelayInput): NetworkDelayBreakdown {
  const propagationMs = Math.max(0, input.distanceKm / 200);
  const bits = Math.max(0, input.payloadBytes) * 8;
  const bitsPerMs = Math.max(0.001, input.bandwidthMbps) * 1000;
  const transmissionMs = bits / bitsPerMs;
  const queueMs = Math.max(0, input.queueDelayMs);
  const processingMs = Math.max(0, input.processingDelayMs);

  return {
    propagationMs,
    transmissionMs,
    queueMs,
    processingMs,
    totalOneWayMs: propagationMs + transmissionMs + queueMs + processingMs,
  };
}

/**
 * Produces deterministic protocol message sequences for TCP handshake, UDP fire-and-forget,
 * TLS 1.2 (2-RTT handshake) vs TLS 1.3 (1-RTT handshake), and keep-alive connection reuse.
 */
export function simulateConnectionHandshake(options: {
  readonly protocol: HandshakeProtocol;
  readonly rttMs: number;
  readonly connectionReused?: boolean;
  readonly dropSynAck?: boolean;
}): ConnectionLifecycleResult {
  const oneWayMs = Math.max(1, options.rttMs / 2);
  const steps: ProtocolMessageStep[] = [];
  let elapsed = 0;

  if (options.protocol === "udp") {
    elapsed += oneWayMs;
    steps.push({
      step: 1,
      from: "Client",
      to: "Server",
      packetLabel: "UDP Datagram (seq N/A · zero handshake)",
      tcpStateClient: "STATELESS",
      tcpStateServer: "STATELESS",
      elapsedMs: elapsed,
      rttIndex: 0.5,
      explanation: "UDP immediately transmits payload without waiting for handshake ACKs; no retransmission guarantee.",
    });
    return {
      protocol: "udp",
      handshakeRtts: 0,
      timeToFirstAppByteMs: elapsed,
      steps,
    };
  }

  if (options.connectionReused) {
    elapsed += oneWayMs;
    steps.push({
      step: 1,
      from: "Client",
      to: "Server",
      packetLabel: "HTTP/TLS App Data (Pooled Keep-Alive)",
      tcpStateClient: "ESTABLISHED (REUSED)",
      tcpStateServer: "ESTABLISHED (REUSED)",
      elapsedMs: elapsed,
      rttIndex: 0.5,
      explanation: "Connection pooling reuses existing TCP+TLS socket, saving 1–3 RTTs before transmitting.",
    });
    return {
      protocol: options.protocol,
      handshakeRtts: 0,
      timeToFirstAppByteMs: elapsed,
      steps,
    };
  }

  // TCP 3-way handshake
  elapsed += oneWayMs;
  steps.push({
    step: 1,
    from: "Client",
    to: "Server",
    packetLabel: "TCP SYN (seq=1000)",
    tcpStateClient: "SYN_SENT",
    tcpStateServer: "LISTEN",
    elapsedMs: elapsed,
    rttIndex: 0.5,
    explanation: "Client initiates connection with random Initial Sequence Number (ISN=1000).",
  });

  if (options.dropSynAck) {
    elapsed += oneWayMs * 2;
    steps.push({
      step: 2,
      from: "Server",
      to: "Client",
      packetLabel: "TCP SYN-ACK (DROPPED IN TRANSIT)",
      tcpStateClient: "SYN_SENT (Waiting RTO)",
      tcpStateServer: "SYN_RECEIVED",
      elapsedMs: elapsed,
      rttIndex: 1.5,
      lost: true,
      explanation: "Packet loss causes RTO backoff before SYN/SYN-ACK retransmission succeeds.",
    });
  }

  elapsed += oneWayMs;
  steps.push({
    step: steps.length + 1,
    from: "Server",
    to: "Client",
    packetLabel: "TCP SYN-ACK (seq=5000, ack=1001)",
    tcpStateClient: "ESTABLISHED",
    tcpStateServer: "SYN_RECEIVED",
    elapsedMs: elapsed,
    rttIndex: 1,
    explanation: "Server acknowledges client ISN+1 and advertises its own ISN=5000.",
  });

  elapsed += oneWayMs;
  steps.push({
    step: steps.length + 1,
    from: "Client",
    to: "Server",
    packetLabel:
      options.protocol === "tls13"
        ? "TCP ACK + TLS 1.3 ClientHello + KeyShare"
        : "TCP ACK (ack=5001)",
    tcpStateClient: "ESTABLISHED",
    tcpStateServer: "ESTABLISHED",
    elapsedMs: elapsed,
    rttIndex: 1.5,
    explanation:
      options.protocol === "tls13"
        ? "Client piggybacks TLS 1.3 ClientHello onto final TCP ACK, overlapping crypto setup."
        : "TCP three-way handshake complete; connection is ESTABLISHED.",
  });

  if (options.protocol === "tcp") {
    return {
      protocol: "tcp",
      handshakeRtts: 1,
      timeToFirstAppByteMs: elapsed,
      steps,
    };
  }

  if (options.protocol === "tls13") {
    elapsed += oneWayMs;
    steps.push({
      step: steps.length + 1,
      from: "Server",
      to: "Client",
      packetLabel: "TLS 1.3 ServerHello + Cert + Finished",
      tcpStateClient: "TLS_HANDSHAKE",
      tcpStateServer: "TLS_READY",
      elapsedMs: elapsed,
      rttIndex: 2,
      explanation: "TLS 1.3 negotiates cipher and key share in 1 TLS RTT (2 RTT total including TCP).",
    });

    elapsed += oneWayMs;
    steps.push({
      step: steps.length + 1,
      from: "Client",
      to: "Server",
      packetLabel: "TLS Finished + Encrypted HTTP Request",
      tcpStateClient: "ENCRYPTED_DATA",
      tcpStateServer: "ENCRYPTED_DATA",
      elapsedMs: elapsed,
      rttIndex: 2.5,
      explanation: "Encrypted HTTP request leaves immediately after verifying server Finished.",
    });

    return {
      protocol: "tls13",
      handshakeRtts: 2,
      timeToFirstAppByteMs: elapsed,
      steps,
    };
  }

  // TLS 1.2: Extra RTT for ClientHello + ServerHello/Cert + KeyExchange/Finished
  elapsed += oneWayMs;
  steps.push({
    step: steps.length + 1,
    from: "Client",
    to: "Server",
    packetLabel: "TLS 1.2 ClientHello",
    tcpStateClient: "TLS_HELLO",
    tcpStateServer: "ESTABLISHED",
    elapsedMs: elapsed,
    rttIndex: 2,
    explanation: "Client waits until TCP ACK lands before beginning TLS 1.2 cipher suite exchange.",
  });

  elapsed += oneWayMs;
  steps.push({
    step: steps.length + 1,
    from: "Server",
    to: "Client",
    packetLabel: "TLS 1.2 ServerHello + Certificate + ServerKeyExchange",
    tcpStateClient: "TLS_VERIFY",
    tcpStateServer: "TLS_WAIT_KEY",
    elapsedMs: elapsed,
    rttIndex: 2.5,
    explanation: "Server sends X.509 certificate chain and ephemeral ECDHE parameters.",
  });

  elapsed += oneWayMs;
  steps.push({
    step: steps.length + 1,
    from: "Client",
    to: "Server",
    packetLabel: "ClientKeyExchange + ChangeCipherSpec + Finished",
    tcpStateClient: "TLS_FINISHED",
    tcpStateServer: "TLS_VERIFY_MAC",
    elapsedMs: elapsed,
    rttIndex: 3,
    explanation: "Second TLS RTT finishes key confirmation before application HTTP data flows.",
  });

  elapsed += oneWayMs;
  steps.push({
    step: steps.length + 1,
    from: "Server",
    to: "Client",
    packetLabel: "Server ChangeCipherSpec + Encrypted HTTP Allowed",
    tcpStateClient: "ENCRYPTED_DATA",
    tcpStateServer: "ENCRYPTED_DATA",
    elapsedMs: elapsed,
    rttIndex: 3.5,
    explanation: "TLS 1.2 required 3 full RTTs (1 TCP + 2 TLS) prior to encrypted payload exchange.",
  });

  return {
    protocol: "tls12",
    handshakeRtts: 3,
    timeToFirstAppByteMs: elapsed,
    steps,
  };
}
