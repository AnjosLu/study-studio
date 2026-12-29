// Run: node tests/check.cjs
// Test course-style JavaScript with simulated DOM/storage/HTTP responses.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const elements=new Map(),storage=new Map();
const requests=[];let denyLocation=false;
function element(id){
  if(!elements.has(id))elements.set(id,{value:"",textContent:"",hidden:false,style:{},open:false,html:"",insertAdjacentHTML(position,html){this.html=html},setAttribute(){},removeAttribute(){},showModal(){this.open=true},close(){this.open=false},reset(){}});
  return elements.get(id);
}
const context=vm.createContext({
  console,Date,encodeURIComponent,setTimeout,clearTimeout,setInterval(){},confirm(){return true},
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  document:{getElementById:element,querySelectorAll:()=>[],readyState:"loading"},
  window:{addEventListener(){},scrollTo(){}},location:{hash:""},
  navigator:{geolocation:{getCurrentPosition(success,error){
    if(denyLocation)error({code:1,message:"Permission denied"});
    else success({coords:{latitude:48.85667,longitude:2.35222}});
  }}},
  fetch:async function(url){
    requests.push(url);
    let data;
    if(url.includes("geocoding-api"))data={results:[{name:"Marseille",country:"France",latitude:43.3,longitude:5.4}]};
    else if(url.includes("bigdatacloud"))data={city:"Paris",countryName:"France"};
    else if(url.includes("open-meteo"))data={current:{temperature_2m:12,weather_code:2},daily:{temperature_2m_max:[14],temperature_2m_min:[8]}};
    else if(url.includes("dictionaryapi"))data=[{word:"resilience",meanings:[{partOfSpeech:"noun",definitions:[{definition:"Ability to recover"}]}]}];
    else if(url.includes("wikipedia"))data={query:{pages:{1:{pageid:1,title:"User experience",extract:"Design of experiences",index:1}}}};
    else throw new Error("Unexpected URL");
    return {ok:true,json:async()=>data};
  }
});
const root=path.join(__dirname,"..");
for(const file of ["study.js","resources.js"])vm.runInContext(fs.readFileSync(path.join(root,"js",file),"utf8"),context);
const run=code=>vm.runInContext(code,context);
(async()=>{
  run("initApplication()");
  assert.equal(JSON.parse(storage.get("studyStudio.dailyDataList")).length,21);
  assert.equal(JSON.parse(storage.get("studyStudio.savedWords")).length,5);
  assert.equal(JSON.parse(storage.get("studyStudio.savedTopics")).length,3);
  assert.equal(element("loadSample").disabled,true);
  run("initApplication()");
  assert.equal(JSON.parse(storage.get("studyStudio.dailyDataList")).length,21);
  run("removeSampleSessions(); while(savedWords.length) removeWord(0); while(savedTopics.length) removeTopic(0); initApplication()");
  assert.equal(JSON.parse(storage.get("studyStudio.dailyDataList")).length,0);
  assert.equal(JSON.parse(storage.get("studyStudio.savedWords")).length,0);
  assert.equal(JSON.parse(storage.get("studyStudio.savedTopics")).length,0);
  run(`const backdropDialog={id:"settingsDialog",open:true,getBoundingClientRect(){return {left:20,right:200,top:20,bottom:200}},close(){this.open=false}};
    closeOnBackdrop({currentTarget:backdropDialog,target:backdropDialog,clientX:50,clientY:50})`);
  assert.equal(run("backdropDialog.open"),true);
  run("closeOnBackdrop({currentTarget:backdropDialog,target:backdropDialog,clientX:10,clientY:50})");
  assert.equal(run("backdropDialog.open"),false);

  element("subject").value="UX Design";element("measurementDate").value=run("dateKey(new Date())");element("hours").value="1";element("minutes").value="30";element("notes").value="<script>test</script>";
  run("saveData({preventDefault(){}})");
  assert.equal(JSON.parse(storage.get("studyStudio.dailyDataList"))[0].measuredValue,5400);
  assert.equal(element("dailyTotal").textContent,"1h 30m");
  assert.equal(element("monthlyTotal").textContent,"1h 30m");
  assert.equal(element("averageDaily").textContent,"1h 30m");
  assert.equal(element("longestSession").textContent,"1h 30m");
  assert.equal(element("shortestSession").textContent,"1h 30m");
  assert.match(element("sessionTable").html,/&lt;script&gt;/);
  run("activeSession={subject:'UX Design',date:dateKey(new Date()),startedAt:Date.now()-62000,accumulatedMs:0,status:'running',notes:''}; toggleTimer()");
  assert.equal(run("getElapsedSeconds()"),62);
  assert.equal(run("activeSession.status"),"paused");
  run("finishTimer()");
  assert.equal(run("activeSession.status"),"finished");
  assert.equal(element("timerToggle").textContent,"Resume timer");
  assert.equal(element("timerFinish").hidden,true);
  assert.equal(element("saveButton").disabled,false);
  element("subject").value="Digital Accessibility";
  element("notes").value="Continued studying";
  run("toggleTimer()");
  assert.equal(run("activeSession.status"),"running");
  assert.equal(run("activeSession.accumulatedMs>=62000"),true);
  assert.equal(run("activeSession.subject"),"Digital Accessibility");
  assert.equal(run("activeSession.notes"),"Continued studying");
  assert.equal(element("saveButton").disabled,true);
  assert.equal(element("timerFinish").hidden,false);
  assert.equal(JSON.parse(storage.get("studyStudio.dailyDataList")).length,1);
  run("activeSession.startedAt-=30000;finishTimer()");
  assert.equal(run("getElapsedSeconds()>=92"),true);
  assert.equal(element("notes").value,"Continued studying");
  run("saveData({preventDefault(){}})");
  assert.equal(JSON.parse(storage.get("studyStudio.dailyDataList")).length,2);
  assert.equal(storage.has("studyStudio.activeSession"),false);
  element("newSubject").value="Information Architecture";
  run("addSubject({preventDefault(){}})");
  assert.ok(JSON.parse(storage.get("studyStudio.subjects")).includes("Information Architecture"));
  assert.match(element("subject").html,/Information Architecture/);
  element("newSubject").value="information architecture";
  run("addSubject({preventDefault(){}})");
  assert.equal(run("subjects.filter(s=>s.toLowerCase()==='information architecture').length"),1);
  run("removeSubject(subjects.indexOf('UX Design'))");
  assert.doesNotMatch(element("subject").html,/UX Design/);
  assert.match(element("filterSubject").html,/UX Design/);
  assert.equal(JSON.parse(storage.get("studyStudio.dailyDataList")).length,2);
  assert.equal(JSON.parse(storage.get("studyStudio.subjects")).includes("UX Design"),false);
  assert.match(element("greeting").textContent,/^Good (morning|afternoon|evening)\.$/);
  // Verify daily average includes a day with no sessions, and month/min/max.
  run(`const originalSessions=dailyDataList;
    const twoDaysAgo=new Date();twoDaysAgo.setDate(twoDaysAgo.getDate()-2);
    dailyDataList=[
      {dailyDataID:1,measurementDate:dateKey(twoDaysAgo),subject:"Other",measuredValue:3600},
      {dailyDataID:2,measurementDate:dateKey(new Date()),subject:"Other",measuredValue:7200}
    ];
    displayStudyDataList()`);
  assert.equal(element("averageDaily").textContent,"1h 0m");
  assert.equal(element("longestSession").textContent,"2h 0m");
  assert.equal(element("shortestSession").textContent,"1h 0m");
  assert.equal(element("monthlyTotal").textContent,run('dateKey(twoDaysAgo).slice(0,7)===dateKey(new Date()).slice(0,7)?"3h 0m":"2h 0m"'));
  element("filterSubject").value="No matching subject";
  run("displayStudyDataList()");
  assert.equal(element("monthlyTotal").textContent,"0h 0m");
  assert.equal(element("shortestSession").textContent,"—");
  element("filterSubject").value="";
  run("dailyDataList=originalSessions;displayStudyDataList()");
  const ownSessions=JSON.parse(storage.get("studyStudio.dailyDataList"));
  run("loadSampleSessions();loadSampleSessions()");
  const withSamples=JSON.parse(storage.get("studyStudio.dailyDataList"));
  assert.equal(withSamples.length,ownSessions.length+21);
  assert.equal(withSamples.filter(item=>item.isSample).length,21);
  assert.equal(new Set(withSamples.map(item=>item.dailyDataID)).size,withSamples.length);
  assert.equal(element("sampleNotice").hidden,false);
  run("removeSampleSessions()");
  assert.deepEqual(JSON.parse(storage.get("studyStudio.dailyDataList")),ownSessions);
  assert.equal(element("sampleNotice").hidden,true);
  await run("loadWeather()");
  assert.equal(element("weatherTemp").textContent,"12°C");
  assert.match(element("weatherIcon").innerHTML,/<path/);
  assert.equal(run("[0,2,3,45,71,61,95].every(code=>typeof weatherIcons[weatherDescription(code).icon]==='string')"),true);

  run("preferences.locationMode='auto'");
  await run("loadWeather()");
  assert.equal(element("weatherCity").textContent,"Paris, France");
  assert.ok(requests.some(url=>url.includes("reverse-geocode-client?latitude=48.86&longitude=2.35")));
  assert.ok(requests.some(url=>url.includes("forecast?latitude=48.86&longitude=2.35")));
  assert.equal(element("locationSource").hidden,false);
  denyLocation=true;
  await run("loadWeather()");
  assert.equal(element("weatherCity").textContent,"Marseille, France");
  assert.match(element("weatherNotice").textContent,/Location permission denied.*fallback city/);
  assert.equal(element("locationSource").hidden,true);
  assert.equal(element("weatherTemp").textContent,"12°C");

  element("dictionaryWord").value="resilience";await run("searchDictionary()");
  run("saveWord()");assert.equal(JSON.parse(storage.get("studyStudio.savedWords"))[0].word,"resilience");
  element("topicQuery").value="UX design";await run("searchTopics()");
  assert.match(element("topicResults").html,/<table class="topic-table">/);
  assert.match(element("topicResults").html,/User experience/);
  run("saveTopic(0)");assert.equal(JSON.parse(storage.get("studyStudio.savedTopics"))[0].title,"User experience");
  element("topicQuery").value="";
  run("resetTopicSearch(false)");
  assert.equal(element("topicStatus").textContent,"");
  assert.equal(run("foundTopics.length"),0);
  assert.equal(JSON.parse(storage.get("studyStudio.savedTopics")).length,1);
  element("topicQuery").value="UX design";
  const pendingSearch=run("searchTopics()");
  run("resetTopicSearch()");
  await pendingSearch;
  assert.equal(run("foundTopics.length"),0);
  assert.equal(element("topicStatus").textContent,"");
  element("quickTopic").value="UX design";
  await run("searchFromOverview({preventDefault(){}})");
  run('showPage("explore")'); // The hashchange must not reset the overview search.
  assert.equal(element("topicQuery").value,"UX design");
  assert.equal(run("foundTopics.length"),1);
  run('showPage("overview");showPage("explore")');
  assert.equal(element("topicQuery").value,"");
  assert.equal(run("foundTopics.length"),0);

  console.log("PASS: manual sessions, storage, totals, escaped HTML, timer pause/finish/save, custom subjects and retained history, mocked automatic and fallback weather, dictionary and topic API response handling.");
})().catch(err=>{console.error(err);process.exitCode=1;});
