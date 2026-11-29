import {expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {AnswerText} from "../src/components/AnswerText";
import {Restored} from "../src/components/InputPanel";
it("restores token leaves inside formatted lists and escapes untrusted values",()=>{
 const vault=new Map([["⟦PERSON_1⟧","<script>alert(1)</script>"]]);
 const html=renderToStaticMarkup(<AnswerText text={"- **⟦PERSON_1⟧**\n- [unknown](javascript:test)"} leaf={s=><Restored masked={s} vault={vault}/>}/>);
 expect(html).toContain("<ul><li><strong><mark");expect(html).toContain("&lt;script&gt;");expect(html).toContain("[unknown](javascript:test)");expect(html).not.toContain("<script>");
});
