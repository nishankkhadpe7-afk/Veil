
import {
  prepareCoreRequest,
  authorizeCoreRequest,
} from "../veil-core/request";

import type { Span } from "../veil-core/types";
import { tasks, policy, type Task } from "./tasks";

export function maskedSpans(
  spans: Span[],
  keptTypes: ReadonlySet<string>,
) {
  return spans.filter((span) => !keptTypes.has(span.type));
}

export function prepareRequest(
  raw: string,
  spans: Span[],
  task: Task,
) {
  return prepareCoreRequest(
    raw,
    spans,
    tasks[task],
    policy,
  );
}

export const authorizeRequest = authorizeCoreRequest;
