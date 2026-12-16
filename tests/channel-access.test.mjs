import test from "node:test";
import assert from "node:assert/strict";
import {mayReadChannel,channelReadState,siteAllowed} from "../src/domain/channel-access.ts";
const direct={kind:"direct",participantIds:["member-a","member-b"],restricted:false};
test("direct channels are readable only by their two participants",()=>{assert.equal(mayReadChannel(direct,"member-a",false,false),true);assert.equal(mayReadChannel(direct,"member-b",false,false),true);assert.equal(mayReadChannel(direct,"outsider",true,true),false);});
test("malformed or legacy direct channels stay private",()=>{assert.equal(mayReadChannel({kind:"direct"},"member-a",true,true),false);assert.equal(mayReadChannel({kind:"direct",participantIds:["member-a","member-a"]},"member-a",false,false),false);assert.equal(mayReadChannel({kind:"direct",participantIds:["member-a","member-b","outsider"]},"outsider",false,false),false);});
test("restricted group channels require supervisor or control",()=>{const group={kind:"group",restricted:true};assert.equal(mayReadChannel(group,"member-a",false,false),false);assert.equal(mayReadChannel(group,"member-a",true,false),true);assert.equal(mayReadChannel(group,"member-a",false,true),true);});

test("unread counts exclude the current user and stop at the observed cursor",()=>{const messages=[{createdAt:"2026-12-10T10:00:00.000001+00:00",authorId:"a"},{createdAt:"2026-12-10T10:00:00.000002+00:00",authorId:"b"},{createdAt:"2026-12-10T10:00:00.000003+00:00",authorId:"b"}];assert.deepEqual(channelReadState(messages,"a",messages[1].createdAt),{unread:1,readThrough:messages[2].createdAt});assert.equal(channelReadState(messages,"b").unread,1);});

test("site-scoped records cannot be read outside assigned sites",()=>{assert.equal(siteAllowed("site-a",["site-a"]),true);assert.equal(siteAllowed("site-b",["site-a"]),false);assert.equal(siteAllowed({id:"site-a"},["site-a"]),false);assert.equal(siteAllowed(undefined,["site-a"]),true);});
test("private group access is limited to its participants",()=>{const group={kind:"group",participantIds:["a","b","c"],restricted:false};assert.equal(mayReadChannel(group,"b",false,false),true);assert.equal(mayReadChannel(group,"outsider",true,true),false);assert.equal(mayReadChannel({...group,participantIds:[]},"a",false,false),false);assert.equal(mayReadChannel({...group,participantIds:["a","a"]},"a",false,false),false);});
