import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
const require=createRequire(import.meta.url);
const {Gpt63Astra}=require("../dist/nodes/Gpt63Astra/Gpt63Astra.node.js");
const {BeatApiApi}=require("../dist/credentials/BeatApiApi.credentials.js");
const workflows=readdirSync("workflows").map(f=>JSON.parse(readFileSync("workflows/"+f)));

test("all native graph connections resolve; no exported credentials",()=>{
  assert.equal(workflows.length,3);
  for(const w of workflows) {
    const names=new Set(w.nodes.map(n=>n.name));
    assert.equal(names.size,w.nodes.length);
    const seen=new Set();
    function visit(name) {
      assert.ok(names.has(name)); if(seen.has(name))return; seen.add(name);
      for(const branch of w.connections[name]?.main??[]) for(const edge of branch)visit(edge.node);
    }
    visit("Start");
    assert.equal(seen.size,w.nodes.length);
    for(const n of w.nodes){
      assert.match(n.type,/^n8n-nodes-base\./);
      assert.equal(n.credentials,undefined);
      if(n.parameters.url?.includes("api.beatapi.io")){
        assert.equal(n.parameters.genericAuthType,"httpHeaderAuth");
        assert.ok(n.parameters.jsonBody.includes("gpt-6.3-astra"));
      }
    }
  }
});
test("simulate native expressions, renderer revisions, checkpoint stop and audit output",()=>{
  for(const w of workflows) {
    let name="Start",data={},steps=0,calls=0,last;
    const history={};
    while(name) {
      assert.ok(++steps<45,"workflow did not stop");
      const n=w.nodes.find(n=>n.name===name), p=n.parameters;
      let branch=0;
      const expr=s=>Function("$json","return ("+s.slice(3,-2)+")")(data);
      if(n.type.endsWith(".set")){
        data=Object.fromEntries(p.assignments.assignments.map(a=>[a.name,a.value]));
        if("fileId" in data)data.fileId="file-fixture";
        if("renderer" in data)data.renderer="http://127.0.0.1:8787/render";
      }
      if(n.type.endsWith(".code")) data=Function("$json","$",p.jsCode)(data,k=>({item:{json:history[k]}}))[0].json;
      if(n.type.endsWith(".if")) branch=expr(p.conditions.conditions[0].leftValue)?0:1;
      if(n.type.endsWith(".httpRequest")){
        const body=expr(p.jsonBody);
        if(n.name==="Render shot") {
          assert.ok(Number.isFinite(body.exposure));
          data={frames:[{seconds:0,url:"data:image/png;base64,eA=="}],wav:"eA=="};
        }else {
          assert.equal(body.model,"gpt-6.3-astra");
          const review={done:++calls===2,draft:"timed shot",evidence:"checked",accepted:calls===2,exposure_delta:0.25,observations:"0.5s rim light"};
          data={output:[{type:"message",content:[{type:"output_text",text:JSON.stringify(review)}]}]};
        }
      }
      history[name]=data;
      last=name; name=w.connections[name]?.main[branch]?.[0]?.node;
    }
    assert.ok(["Report","Final review","Final brief"].includes(last));
    assert.equal(calls,last==="Report"?1:2);
  }
});
test("compiled community node sends all four operations via its credential",async()=>{
  const node=new Gpt63Astra();
  assert.equal(new BeatApiApi().name,node.description.credentials[0].name);
  const operations=["responses","chat","checkpoint","audit"], requests=[];
  const ctx={
    getInputData:()=>operations.map(()=>({json:{}})),
    getNodeParameter:(key,i)=>({operation:operations[i],prompt:"shot",draft:"first",fileId:"file-id",wav:"eA=="})[key],
    continueOnFail:()=>false,
    helpers:{httpRequestWithAuthentication:async(cred,req)=>{assert.equal(cred,"beatApiApi");requests.push(req);return {ok:true};}}
  };
  assert.equal((await node.execute.call(ctx))[0].length,4);
  assert.equal(requests[1].url,"https://api.beatapi.io/v1/chat/completions");
  assert.ok(requests[2].body.input.includes("first"));
  assert.equal(requests[3].body.input[0].content.at(-1).type,"input_audio");
});
