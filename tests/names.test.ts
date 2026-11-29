import {expect,it,vi} from "vitest";
import {regexDetect} from "../src/pipeline/regex";
import {prepareRequest} from "../src/pipeline/request";
import {nanoDetect} from "../src/pipeline/nano";
it.each(["Dear","Hi","Hello","Dr.","Mr","Ms","Mrs.","Employee:","Patient:","Customer:","Account holder:","Name:","Recruiter:"])("protects names after %s without Nano",cue=>{
  const text=cue+" Riya Vale,\nContact RIYA VALE today.";
  const request=prepareRequest(text,regexDetect(text),"Explain");
  expect(request.prompt.toLowerCase()).not.toContain("riya");
  expect(request.counts.PERSON).toBe(2);
});
it.each(["Dear Sir","Dear Team"])("keeps generic greeting %s",s=>expect(regexDetect(s)).toEqual([]));
it("retries a cued chunk when Nano misses the name",async()=>{
 const infer=vi.fn().mockResolvedValueOnce({source:"on_device",text:'{"entities":[]}'}).mockResolvedValueOnce({source:"on_device",text:'{"entities":[{"text":"riya","type":"PERSON"}]}'});
 expect(await nanoDetect("Dear riya,",infer,()=>{})).toEqual([{start:5,end:9,type:"PERSON"}]);
 expect(infer).toHaveBeenCalledTimes(2);
});
