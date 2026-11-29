/// <reference lib="webworker" />

import type { WorkerCommand, WorkerEvent } from "./protocol";
import { SimulationWorkerController } from "./simulationWorkerCore";

const ctx = self as unknown as DedicatedWorkerGlobalScope;

const controller = new SimulationWorkerController((event: WorkerEvent) => {
  ctx.postMessage(event);
});

ctx.onmessage = (message: MessageEvent<WorkerCommand>) => {
  controller.handleCommand(message.data);
};
