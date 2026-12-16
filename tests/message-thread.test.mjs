import test from "node:test";
import assert from "node:assert/strict";
import {buildThread,eventProblem,shownText} from "../src/domain/message-thread.ts";
const at=(n)=>`2026-12-10T10:00:${String(n).padStart(2,"0")}.000Z`;
const base=[{id:"a",channel:"c",from:"Ann",at:at(1),text:"Hello"},{id:"b",channel:"c",from:"Bob",at:at(2),text:"Gate B open"},{id:"x",channel:"other",from:"Ann",at:at(3),text:"Elsewhere"}];
const ev=(id,n,from,kind,targetId,extra={})=>({id,channel:"c",from,at:at(n),text:extra.text??kind,kind,targetId,...extra});
test("events never appear as messages and other channels are ignored",()=>{
  const t=buildThread([...base,ev("e1",4,"Bob","reaction","a",{emoji:"👍",op:"add",text:"👍"})],"c");
  assert.deepEqual(t.items.map((m)=>m.id),["a","b"]);
});
test("reactions toggle per person and group by emoji",()=>{
  const t=buildThread([...base,ev("e1",4,"Bob","reaction","a",{emoji:"👍",op:"add"}),ev("e2",5,"Cat","reaction","a",{emoji:"👍",op:"add"}),ev("e3",6,"Bob","reaction","a",{emoji:"👍",op:"remove"}),ev("e4",7,"Bob","reaction","a",{emoji:"✅",op:"add"})],"c");
  assert.deepEqual(t.byId.get("a").reactions,[{emoji:"👍",by:["Cat"]},{emoji:"✅",by:["Bob"]}]);
});
test("only the sender can edit, and the original text is kept",()=>{
  const t=buildThread([...base,ev("e1",4,"Bob","edit","a",{text:"Hacked"}),ev("e2",5,"Ann","edit","a",{text:"Hello team"})],"c");
  const a=t.byId.get("a");assert.equal(a.text,"Hello");assert.equal(shownText(a),"Hello team");assert.equal(a.edited.count,1);
});
test("files, alerts and acknowledgement messages cannot be edited or withdrawn",()=>{
  const msgs=[{id:"f",channel:"c",from:"Ann",at:at(1),text:"Shared a file",file:{path:"p",name:"n.pdf",type:"application/pdf",size:1,sha256:"x"}},{id:"k",channel:"c",from:"Ann",at:at(2),text:"Stand by",kind:"broadcast",ack:{required:true,by:[]}}];
  const t=buildThread([...msgs,ev("e1",3,"Ann","edit","f",{text:"x"}),ev("e2",4,"Ann","withdraw","k"),ev("e3",5,"Ann","withdraw","f")],"c");
  assert.equal(t.byId.get("f").edited,undefined);assert.equal(t.byId.get("k").withdrawn,undefined);assert.ok(t.byId.get("f").withdrawn);
});
test("withdrawn messages cannot be edited afterwards and drop out of pins",()=>{
  const t=buildThread([...base,ev("p",3,"Bob","pin","a",{op:"add"}),ev("w",4,"Ann","withdraw","a"),ev("e",5,"Ann","edit","a",{text:"late"})],"c");
  assert.ok(t.byId.get("a").withdrawn);assert.equal(t.byId.get("a").edited,undefined);assert.equal(t.pins.length,0);
});
test("pins are newest first and can be removed",()=>{
  const t=buildThread([...base,ev("p1",3,"Ann","pin","a",{op:"add"}),ev("p2",4,"Ann","pin","b",{op:"add"}),ev("p3",5,"Ann","pin","a",{op:"remove"})],"c");
  assert.deepEqual(t.pins.map((m)=>m.id),["b"]);
});
test("events pointing at unknown messages are ignored",()=>{
  const t=buildThread([...base,ev("e1",4,"Bob","reaction","nope",{emoji:"👍",op:"add"})],"c");assert.equal(t.items.length,2);
});
test("server rules reject forged events",()=>{
  const target={from:"Ann",channel:"c"};
  const edit={kind:"edit",from:"Bob",channel:"c",text:"x"};
  assert.match(eventProblem(edit,target,false),/own messages/);
  assert.equal(eventProblem({...edit,from:"Ann"},target,false),null);
  assert.match(eventProblem({...edit,from:"Ann"},{...target,channel:"d"},false),/not in this conversation/);
  assert.match(eventProblem({...edit,from:"Ann"},null,false),/not in this conversation/);
  assert.match(eventProblem({kind:"withdraw",from:"Ann",channel:"c",text:"w"},{...target,ack:{required:true}},false),/acknowledgement/);
  assert.match(eventProblem({kind:"reaction",from:"Bob",channel:"c",text:"x",op:"add"},target,false),/Choose a reaction/);
  assert.match(eventProblem({kind:"pin",from:"Bob",channel:"c",text:"p",op:"add"},target,false),/cannot pin/);
  assert.equal(eventProblem({kind:"pin",from:"Bob",channel:"c",text:"p",op:"add"},target,true),null);
  assert.match(eventProblem({kind:"reaction",from:"Bob",channel:"c",text:"x",emoji:"👍",op:"add"},{...target,kind:"reaction"},false),/not in this conversation/);
});

const shareStart=Date.parse("2026-12-10T10:00:00.000Z");
const shareAt=(sec)=>new Date(shareStart+sec*1000).toISOString();
test("share events are supervisor only and appear on the thread",()=>{
  const base=[{id:"a",channel:"c",from:"Ann",at:shareAt(1),text:"Site secure"}];
  const t=buildThread([...base,{id:"s",channel:"c",from:"Sup",at:shareAt(2),text:"Shared",kind:"share",targetId:"a",op:"add"}],"c");
  assert.equal(t.byId.get("a").shared.by,"Sup");
  const t2=buildThread([...base,{id:"s",channel:"c",from:"Sup",at:shareAt(2),text:"Shared",kind:"share",targetId:"a",op:"add"},{id:"u",channel:"c",from:"Sup",at:shareAt(3),text:"Unshared",kind:"share",targetId:"a",op:"remove"}],"c");
  assert.equal(t2.byId.get("a").shared,undefined);
});
