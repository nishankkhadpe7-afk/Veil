import {describeCloudError} from "../src/lib/cloudError";
import {it,expect} from "vitest";
it.each([[403,"App Check","Access denied"],[403,"SERVICE_DISABLED","Enable Firebase"],[404,"","model"],[429,"","quota"],[undefined,"Failed to fetch","Network"]])("maps %s %s without exposing server text",(status,message,expected)=>{
  const result=describeCloudError({status,code:"secret-api-key",message:message+" token=private123 raw document"});
  expect(result).toContain(expected);expect(result).not.toMatch(/private123|raw document|secret-api-key/);
});
