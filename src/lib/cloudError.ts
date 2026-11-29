export function describeCloudError(error: unknown) {
  const e = error as {code?: unknown; message?: unknown; customErrorData?: {status?: unknown}; status?:unknown} | null;
  const message=String(e?.message??"").toLowerCase();
  const code=["fetch-error","request-error","api-not-enabled","error","ai/fetch-error","ai/request-error","ai/api-not-enabled","ai/error","appCheck/fetch-status-error"].find(c=>c===e?.code);
  const http=e?.customErrorData?.status??e?.status;
  const status=typeof http==="number" && Number.isInteger(http) && http>=400 && http<=599 ? http:undefined;
  let reason="The cloud request failed.";
  if (/service_disabled|api.{0,60}(disabled|not enabled|has not been used)/.test(message)||code?.endsWith("api-not-enabled")) reason="Enable Firebase AI Logic for this project.";
  else if(status===401||status===403||/app.?check/.test(message))reason="Access denied. Check App Check and project permissions.";
  else if(status===404||/model.{0,50}not found/.test(message))reason="The configured model or endpoint is unavailable.";
  else if(status===429||/quota|resource_exhausted/.test(message))reason="Cloud quota or rate limit reached.";
  else if(/network|failed to fetch|offline/.test(message))reason="Network connection failed.";
  return [reason,code,status].filter(Boolean).join(" ");
}
