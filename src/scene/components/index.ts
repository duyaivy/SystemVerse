"use client";

import * as React from "react";
import {
  BaseInfrastructureNode,
  type BaseInfrastructureNodeProps,
  type InfrastructureNodeProps,
} from "./BaseInfrastructureNode";
import { CacheNode } from "./CacheNode";
import { ClientNode } from "./ClientNode";
import { ClusterNode } from "./ClusterNode";
import { DataPacket, type DataPacketProps } from "./DataPacket";
import { DatabaseNode } from "./DatabaseNode";
import { ExternalServiceNode } from "./ExternalServiceNode";
import { GatewayNode } from "./GatewayNode";
import { LoadBalancerNode } from "./LoadBalancerNode";
import { NetworkEdge, type NetworkEdgeProps } from "./NetworkEdge";
import { NodeLabel, type NodeLabelProps } from "./NodeLabel";
import {
  NodeStatusIndicator,
  type NodeStatusIndicatorProps,
} from "./NodeStatusIndicator";
import { QueueNode } from "./QueueNode";
import { RegionBoundary, type RegionBoundaryProps } from "./RegionBoundary";
import {
  SelectionOutline,
  type SelectionOutlineProps,
} from "./SelectionOutline";
import { ServerNode } from "./ServerNode";
import { WorkerNode } from "./WorkerNode";

export {
  BaseInfrastructureNode,
  CacheNode,
  ClientNode,
  ClusterNode,
  DataPacket,
  DatabaseNode,
  ExternalServiceNode,
  GatewayNode,
  LoadBalancerNode,
  NetworkEdge,
  NodeLabel,
  NodeStatusIndicator,
  QueueNode,
  RegionBoundary,
  SelectionOutline,
  ServerNode,
  WorkerNode,
};

export type {
  BaseInfrastructureNodeProps,
  DataPacketProps,
  InfrastructureNodeProps,
  NetworkEdgeProps,
  NodeLabelProps,
  NodeStatusIndicatorProps,
  RegionBoundaryProps,
  SelectionOutlineProps,
};

/**
 * Exhaustive switcher mapping a SceneNodeViewModel.kind to its specialized
 * 3D infrastructure silhouette component.
 */
export function SceneInfrastructureNode(
  props: InfrastructureNodeProps,
): React.JSX.Element {
  switch (props.node.kind) {
    case "client":
      return React.createElement(ClientNode, props);
    case "load_balancer":
      return React.createElement(LoadBalancerNode, props);
    case "app_server":
      return React.createElement(ServerNode, props);
    case "database":
      return React.createElement(DatabaseNode, props);
    case "cache":
      return React.createElement(CacheNode, props);
    case "api_gateway":
      return React.createElement(GatewayNode, props);
    case "message_queue":
      return React.createElement(QueueNode, props);
    case "worker":
      return React.createElement(WorkerNode, props);
    case "external_service":
      return React.createElement(ExternalServiceNode, props);
    case "cluster":
      return React.createElement(ClusterNode, props);
  }
}
