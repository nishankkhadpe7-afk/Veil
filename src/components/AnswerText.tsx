import {Fragment,type ReactNode} from "react";

export function AnswerText({text,leaf=(s)=>s}:{text:string;leaf?:(s:string)=>ReactNode}){
  function inline(line:string){
    return line.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g).map((part,i)=>{
      let node:ReactNode;
      if(i%2===0)node=leaf(part);
      else if(part.startsWith("**"))node=<strong>{leaf(part.slice(2,-2))}</strong>;
      else if(part.startsWith("*"))node=<em>{leaf(part.slice(1,-1))}</em>;
      else node=<code>{leaf(part.slice(1,-1))}</code>;
      return <Fragment key={i}>{node}</Fragment>;
    });
  }
  const blocks:ReactNode[]=[];
  const lines=text.split(/\r?\n/);
  const list=/^\s*(?:(\d+)\.|[-*])\s+(.*)$/;
  for(let i=0;i<lines.length;){
    const start=i,line=lines[i++],match=list.exec(line);
    if(!line.trim())continue;
    if(match){
      const items=[match[2]];
      while(i<lines.length){
        const next=list.exec(lines[i]);
        if(!next||Boolean(next[1])!==Boolean(match[1]))break;
        items.push(next[2]);i++;
      }
      const entries=items.map((s,j)=><li key={j}>{inline(s)}</li>);
      blocks.push(match[1]?<ol key={start} start={Number(match[1])}>{entries}</ol>:<ul key={start}>{entries}</ul>);
    }else if(/^#{1,2}\s/.test(line))blocks.push(<p key={start}><strong>{inline(line.replace(/^#{1,2}\s+/,""))}</strong></p>);
    else blocks.push(<p key={start}>{inline(line)}</p>);
  }
  return <div className="answer-text">{blocks}</div>;
}
