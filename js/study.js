/* Study Studio - main application.
   The course method: variables, functions, events, arrays of objects,
   JSON.stringify / JSON.parse, forEach and dynamic HTML. */

const defaultSubjects = ["Front-end Development", "UX Design", "Digital Accessibility", "Content Marketing", "Communication", "Languages", "Other"];
let subjects = defaultSubjects.slice();
let dailyDataList = [];
let preferences = {goalMinutes:180, city:"Marseille", locationMode:"manual"};
let activeSession = null;
let logMode = "manual";
let currentPage = "";

// Read the stored JSON string and turn it back into JavaScript data.
function readStorage(key, defaultValue){
  try{
    const dataString = localStorage.getItem(key);
    if(dataString !== null) return JSON.parse(dataString);
  }catch(error){ console.error(error); }
  return defaultValue;
}

// Local Storage stores strings, not JavaScript objects.
function writeStorage(key, value){
  localStorage.setItem(key, JSON.stringify(value));
}

function escapeHTML(value){
  return String(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}

function dateKey(date){
  const year = date.getFullYear();
  const month = String(date.getMonth()+1).padStart(2,"0");
  const day = String(date.getDate()).padStart(2,"0");
  return year+"-"+month+"-"+day;
}

function formatDuration(seconds){
  const totalMinutes = Math.floor(seconds/60);
  if(seconds>0 && seconds<60) return seconds+"s";
  return Math.floor(totalMinutes/60)+"h "+totalMinutes%60+"m";
}

function formatPreciseDuration(seconds){
  return formatDuration(seconds)+(seconds>=60 && seconds%60!==0?" "+seconds%60+"s":"");
}

function formatClock(seconds){
  return [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60].map(function(value){
    return String(value).padStart(2,"0");
  }).join(":");
}

function initApplication(){
  const firstVisit = localStorage.getItem("studyStudio.dailyDataList") === null;
  dailyDataList = readStorage("studyStudio.dailyDataList", []);
  if(!Array.isArray(dailyDataList)) dailyDataList = [];
  preferences = readStorage("studyStudio.preferences", preferences);
  activeSession = readStorage("studyStudio.activeSession", null);

  const storedSubjects = readStorage("studyStudio.subjects", defaultSubjects);
  subjects = Array.isArray(storedSubjects) && storedSubjects.length > 0
    ? storedSubjects.filter(function(item){return typeof item === "string" && item.trim() !== "";})
    : defaultSubjects.slice();
  if(subjects.length===0) subjects=defaultSubjects.slice();
  // Preserve a previously started timer's subject.
  if(activeSession && !subjects.includes(activeSession.subject)) subjects.push(activeSession.subject);
  refreshSubjectOptions();
  document.getElementById("measurementDate").value = dateKey(new Date());
  document.getElementById("measurementDate").max = dateKey(new Date());

  showPage(location.hash.slice(1) || "overview");
  displayDailyDataList();
  displayStudyDataList();
  displaySavedResources();
  // Only initialise sample sessions when no study history has been stored.
  if(firstVisit) loadSampleSessions();
  updateTimer();
  setInterval(updateTimer,1000);
  loadWeather();
}

// Like the teacher's demonstration, initialise when the document is ready.
document.onreadystatechange = function(){
  if(document.readyState === "complete") initApplication();
};

window.addEventListener("hashchange",function(){showPage(location.hash.slice(1) || "overview");});

function showPage(page){
  if(!["overview","study-log","vocabulary","explore"].includes(page)) page="overview";
  if(page==="explore" && currentPage!==page) resetTopicSearch();
  currentPage=page;
  document.querySelectorAll(".page").forEach(function(item,index){
    item.hidden = item.id !== "page-" + page;
  });
  document.querySelectorAll(".navigation a").forEach(function(item,index){
    if(item.dataset.page === page) item.setAttribute("aria-current","page");
    else item.removeAttribute("aria-current");
  });
  if(page === "study-log") displayStudyDataList();
  // Route hashes do not match element IDs, so the browser cannot jump past the header.
  window.scrollTo(0,0);
}

function openLog(mode){
  document.getElementById("formError").textContent="";
  document.getElementById("measurementDate").value=dateKey(new Date());
  setLogMode(activeSession ? "timer" : mode);
  if(activeSession){
    document.getElementById("subject").value=activeSession.subject;
    document.getElementById("notes").value=activeSession.notes || "";
  }
  const dialog=document.getElementById("logDialog");
  if(!dialog.open) dialog.showModal();
  updateTimer();
}

// A backdrop click targets the dialog, but falls outside its visible rectangle.
function closeOnBackdrop(event){
  const dialog=event.currentTarget;
  if(event.target!==dialog) return;
  const bounds=dialog.getBoundingClientRect();
  if(event.clientX<bounds.left || event.clientX>bounds.right ||
     event.clientY<bounds.top || event.clientY>bounds.bottom){
    if(dialog.id==="logDialog") closeLog();
    else dialog.close();
  }
}

function closeLog(){
  if(activeSession){
    activeSession.notes=document.getElementById("notes").value;
    writeStorage("studyStudio.activeSession",activeSession);
  }
  document.getElementById("logDialog").close();
}

function setLogMode(mode){
  if(activeSession && mode==="manual") return;
  logMode=mode;
  document.getElementById("manualFields").hidden=mode!=="manual";
  document.getElementById("timerFields").hidden=mode!=="timer";
  ["measurementDate","hours","minutes"].forEach(function(id){document.getElementById(id).disabled=mode==="timer";});
  document.getElementById("manualTab").setAttribute("aria-pressed",mode==="manual");
  document.getElementById("timerTab").setAttribute("aria-pressed",mode==="timer");
  updateTimer();
}

function nextID(){
  let maximum=0;
  dailyDataList.forEach(function(item,index){maximum=Math.max(maximum,item.dailyDataID);});
  return maximum+1;
}

// 1- Read form data; 2- create an object; 3- push into array;
// 4- serialize and save; 5- reset the form; 6- update HTML.
function saveData(event){
  event.preventDefault();
  const subject=document.getElementById("subject").value;
  const notes=document.getElementById("notes").value.trim();
  let measurementDate=document.getElementById("measurementDate").value;
  let measuredValue=0;
  const error=document.getElementById("formError");
  error.textContent="";
  if(logMode==="manual"){
    const hoursText=document.getElementById("hours").value;
    const minutesText=document.getElementById("minutes").value;
    const hours=Number(hoursText),minutes=Number(minutesText);
    if(hoursText==="" || minutesText==="" || !Number.isInteger(hours) || !Number.isInteger(minutes) || hours<0 || minutes<0 || minutes>59){
      error.textContent="Enter a valid duration in hours and minutes.";return;
    }
    measuredValue=(hours*60+minutes)*60;
  }else{
    if(!activeSession || activeSession.status!=="finished"){error.textContent="Finish your timer first.";return;}
    measuredValue=getElapsedSeconds();
    measurementDate=activeSession.date;
  }
  if(!measurementDate || measurementDate>dateKey(new Date()) || !subjects.includes(subject) || measuredValue<=0 || (logMode==="manual" && measuredValue>86400)){
    error.textContent="Select a subject, valid date and positive study duration (up to 24 hours for manual sessions).";return;
  }
  const dailyDataID=nextID();
  const dailyData={dailyDataID,measurementDate,subject,measuredValue,notes,mode:logMode};
  dailyDataList.push(dailyData);
  writeStorage("studyStudio.dailyDataList",dailyDataList);
  if(logMode==="timer"){activeSession=null;localStorage.removeItem("studyStudio.activeSession");}
  document.getElementById("dataCollectionForm").reset();
  document.getElementById("logDialog").close();
  updateTimer();displayDailyDataList();displayStudyDataList();
}

// Sort a copy: the original data array keeps its original order.
function sortedSessions(){
  return dailyDataList.slice().sort(function(a,b){
    if(a.measurementDate===b.measurementDate) return b.dailyDataID-a.dailyDataID;
    return b.measurementDate.localeCompare(a.measurementDate);
  });
}

// Generate dashboard statistics from the saved measurements.
function displayDailyDataList(){
  const today=new Date();
  const todayKey=dateKey(today);
  const monday=new Date(today);
  monday.setDate(today.getDate()-(today.getDay()+6)%7);
  const days=[];
  for(let i=0;i<7;i++){
    const date=new Date(monday);date.setDate(monday.getDate()+i);
    days.push({date:dateKey(date),label:["M","T","W","T","F","S","S"][i],seconds:0});
  }
  let dailyTotal=0,weeklyTotal=0,weeklyCount=0;
  dailyDataList.forEach(function(item){
    const duration=Number(item.measuredValue);
    if(item.measurementDate===todayKey) dailyTotal+=duration;
    days.forEach(function(day){
      if(item.measurementDate===day.date){
        day.seconds+=duration;
        weeklyTotal+=duration;
        weeklyCount++;
      }
    });
  });
  document.getElementById("todayDate").textContent=today.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"});
  const time=today.getHours();
  let greeting="Good evening.";
  if(time<12) greeting="Good morning.";
  else if(time<18) greeting="Good afternoon.";
  document.getElementById("greeting").textContent=greeting;
  document.getElementById("dailyTotal").textContent=formatDuration(dailyTotal);
  document.getElementById("weeklyTotal").textContent=formatDuration(weeklyTotal);
  document.getElementById("weekSessions").textContent=weeklyCount+" study session"+(weeklyCount===1?"":"s");
  const percent=Math.round(dailyTotal/(preferences.goalMinutes*60)*100);
  document.getElementById("goalBar").style.width=Math.min(percent,100)+"%";
  document.getElementById("goalProgress").setAttribute("aria-valuenow",Math.min(percent,100));
  document.getElementById("goalCaption").textContent=percent+"% of "+formatDuration(preferences.goalMinutes*60)+" goal";
  let max=3600;days.forEach(function(day){max=Math.max(max,day.seconds);});
  let codeHTML="";
  days.forEach(function(day,index){
    const value=(day.seconds/3600).toFixed(1);
    codeHTML+=`<div class="chart-day ${day.date===todayKey?"current":""}" aria-label="${day.date}: ${value} hours"><span class="chart-value">${value}</span><div class="chart-bar" style="height:${Math.max(3,day.seconds/max*115)}px"></div><span>${day.label}</span></div>`;
  });
  const chart=document.getElementById("weekChart");chart.textContent="";chart.insertAdjacentHTML("beforeend",codeHTML);
  const recent=document.getElementById("recentSessions");recent.textContent="";
  let recentHTML="";
  sortedSessions().slice(0,3).forEach(function(item){
    recentHTML+=`<div class="session-row"><div>${escapeHTML(item.subject)}<small>${escapeHTML(item.measurementDate)}</small></div><strong>${formatDuration(item.measuredValue)}</strong></div>`;
  });
  recent.insertAdjacentHTML("beforeend",recentHTML || '<p class="secondary">No sessions yet. Log your first study session.</p>');
}

// As in the demonstration, use a template literal, forEach and insertAdjacentHTML.
function displayStudyDataList(){
  const target=document.getElementById("sessionTable");
  const filter=document.getElementById("filterSubject").value;
  let codeHTML="<table><thead><tr><th>Date</th><th>Subject</th><th>Duration</th><th>Notes</th><th>Action</th></tr></thead><tbody>";
  const today=dateKey(new Date());
  let cumulativeMeasuredValue=0, count=0, monthlyTotal=0;
  let longest=0, shortest=null, firstDate=today;
  sortedSessions().forEach(function(item){
    if(filter!=="" && item.subject!==filter) return;
    const duration=Number(item.measuredValue);
    cumulativeMeasuredValue+=duration;
    count++;
    if(item.measurementDate.slice(0,7)===today.slice(0,7)) monthlyTotal+=duration;
    if(duration>longest) longest=duration;
    if(shortest===null || duration<shortest) shortest=duration;
    if(item.measurementDate<firstDate) firstDate=item.measurementDate;
    codeHTML+=`<tr><td>${escapeHTML(item.measurementDate)}</td><td>${escapeHTML(item.subject)}</td><td>${formatPreciseDuration(item.measuredValue)}</td><td>${escapeHTML(item.notes||"—")}</td><td><button type="button" onclick="deleteSession(${Number(item.dailyDataID)})">Delete</button></td></tr>`;
  });
  codeHTML+="</tbody></table>";
  target.textContent="";
  target.insertAdjacentHTML("beforeend",count?codeHTML:'<p class="secondary">No study sessions to display.</p>');
  document.getElementById("sampleNotice").hidden=!dailyDataList.some(function(item){return item.isSample && (filter==="" || item.subject===filter);});
  document.getElementById("filteredTotal").textContent=count+" session"+(count===1?"":"s")+" · "+formatDuration(cumulativeMeasuredValue);

  // ISO dates represent midnight UTC, so the difference counts calendar days.
  const numberOfDays=(new Date(today)-new Date(firstDate))/86400000+1;
  const average=Math.round(cumulativeMeasuredValue/numberOfDays);
  document.getElementById("monthlyTotal").textContent=formatDuration(monthlyTotal);
  document.getElementById("averageDaily").textContent=formatDuration(average);
  document.getElementById("longestSession").textContent=count ? formatPreciseDuration(longest) : "—";
  document.getElementById("shortestSession").textContent=count ? formatPreciseDuration(shortest) : "—";
}

function deleteSession(id){
  if(!confirm("Delete this study session?")) return;
  dailyDataList=dailyDataList.filter(function(item){return item.dailyDataID!==id;});
  writeStorage("studyStudio.dailyDataList",dailyDataList);
  refreshSubjectOptions();
  displayDailyDataList();displayStudyDataList();
}

// A timestamp-based timer continues to measure time when a tab is hidden.
// accumulatedMs excludes pauses; startedAt is null when not running.
function getElapsedSeconds(){
  if(!activeSession) return 0;
  return Math.floor((activeSession.accumulatedMs+(activeSession.startedAt===null?0:Math.max(0,Date.now()-activeSession.startedAt)))/1000);
}
function toggleTimer(){
  if(!activeSession){
    activeSession={subject:document.getElementById("subject").value,date:dateKey(new Date()),startedAt:Date.now(),accumulatedMs:0,status:"running",notes:document.getElementById("notes").value};
  }else if(activeSession.status==="running"){
    activeSession.accumulatedMs+=Math.max(0,Date.now()-activeSession.startedAt);activeSession.startedAt=null;activeSession.status="paused";
  }else if(activeSession.status==="paused" || activeSession.status==="finished"){
    // Resume an unsaved session without losing its accumulated study time.
    if(document.getElementById("logDialog").open){
      activeSession.subject=document.getElementById("subject").value;
      activeSession.notes=document.getElementById("notes").value;
    }
    activeSession.startedAt=Date.now();activeSession.status="running";
  }
  writeStorage("studyStudio.activeSession",activeSession);updateTimer();
}
function finishTimer(){
  if(!activeSession) return;
  if(activeSession.status==="running"){activeSession.accumulatedMs+=Math.max(0,Date.now()-activeSession.startedAt);activeSession.startedAt=null;}
  if(getElapsedSeconds()<=0){updateTimer();return;}
  activeSession.status="finished";
  if(document.getElementById("logDialog").open) activeSession.notes=document.getElementById("notes").value;
  writeStorage("studyStudio.activeSession",activeSession);
  openLog("timer");updateTimer();
}
function discardTimer(){
  if(!confirm("Discard this study timer?")) return;
  activeSession=null;localStorage.removeItem("studyStudio.activeSession");updateTimer();
}
function updateTimer(){
  const elapsed=getElapsedSeconds();
  const status=activeSession?activeSession.status:"idle";
  document.getElementById("timerDisplay").textContent=formatClock(elapsed);
  document.getElementById("timerMiniDisplay").textContent=formatClock(elapsed);
  document.getElementById("timerStatus").textContent={idle:"Ready to focus",running:"Studying",paused:"Paused",finished:"Session completed"}[status];
  document.getElementById("timerToggle").textContent={idle:"Start timer",running:"Pause",paused:"Resume",finished:"Resume timer"}[status];
  document.getElementById("timerFinish").hidden=status==="finished";
  document.getElementById("timerFinish").disabled=elapsed===0||status==="finished";
  document.getElementById("timerDiscard").hidden=!activeSession;
  document.getElementById("manualTab").disabled=!!activeSession;
  document.getElementById("subject").disabled=!!activeSession && status!=="finished";
  document.getElementById("saveButton").disabled=logMode==="timer"&&status!=="finished";
  document.getElementById("activeTimer").hidden=!activeSession;
  if(activeSession){
    document.getElementById("timerMiniSubject").textContent=activeSession.subject+(status==="finished"?" · Ready to save":"");
    document.getElementById("miniToggle").textContent=status==="running"?"Pause":"Resume";
    document.getElementById("miniToggle").hidden=status==="finished";
  }
}
function openSettings(){
  document.getElementById("goalMinutes").value=preferences.goalMinutes;
  document.getElementById("cityInput").value=preferences.city;
  document.getElementById("autoLocation").checked=preferences.locationMode==="auto";
  document.getElementById("manualLocation").checked=preferences.locationMode!=="auto";
  updateLocationSettings();
  document.getElementById("subjectStatus").textContent="";
  displaySubjects();
  updateSampleButtons();
  document.getElementById("sampleStatus").textContent="";
  document.getElementById("settingsDialog").showModal();
}
function updateLocationSettings(){
  const automatic=document.getElementById("autoLocation").checked;
  document.getElementById("cityLabel").textContent=automatic?"Fallback city":"Weather city";
  document.getElementById("locationPrivacy").hidden=!automatic;
}

function saveSettings(event){
  event.preventDefault();
  preferences={goalMinutes:Number(document.getElementById("goalMinutes").value),city:document.getElementById("cityInput").value.trim(),locationMode:document.getElementById("autoLocation").checked?"auto":"manual"};
  writeStorage("studyStudio.preferences",preferences);
  document.getElementById("settingsDialog").close();displayDailyDataList();loadWeather();
}

// Custom subjects: array, forms, Local Storage and dynamic HTML.
function refreshSubjectOptions(){
  const subjectSelect=document.getElementById("subject");
  const filterSelect=document.getElementById("filterSubject");
  const selectedSubject=subjectSelect.value;
  const selectedFilter=filterSelect.value;
  let codeHTML="";
  subjects.forEach(function(item,index){
    codeHTML+=`<option value="${escapeHTML(item)}">${escapeHTML(item)}</option>`;
  });
  subjectSelect.textContent="";
  subjectSelect.insertAdjacentHTML("beforeend",codeHTML);
  subjectSelect.value=subjects.includes(selectedSubject)?selectedSubject:subjects[0];

  // Past sessions remain filterable, even if a subject has been removed.
  let historySubjects=subjects.slice();
  dailyDataList.forEach(function(item,index){
    if(!historySubjects.includes(item.subject)) historySubjects.push(item.subject);
  });
  codeHTML='<option value="">All subjects</option>';
  historySubjects.forEach(function(item,index){
    codeHTML+=`<option value="${escapeHTML(item)}">${escapeHTML(item)}</option>`;
  });
  filterSelect.textContent="";
  filterSelect.insertAdjacentHTML("beforeend",codeHTML);
  filterSelect.value=historySubjects.includes(selectedFilter)?selectedFilter:"";
}

function displaySubjects(){
  let codeHTML="";
  subjects.forEach(function(item,index){
    const disabled=subjects.length===1 || (activeSession && activeSession.subject===item);
    codeHTML+=`<div class="subject-row"><span>${escapeHTML(item)}</span><button type="button" class="subject-remove" aria-label="Remove ${escapeHTML(item)}" onclick="removeSubject(${index})" ${disabled?"disabled":""}>Remove</button></div>`;
  });
  const list=document.getElementById("subjectList");
  list.textContent="";
  list.insertAdjacentHTML("beforeend",codeHTML);
}

function addSubject(event){
  event.preventDefault();
  const field=document.getElementById("newSubject");
  const status=document.getElementById("subjectStatus");
  const subject=field.value.trim();
  if(subject.length===0 || subject.length>60){
    status.textContent="Enter a subject name of up to 60 characters.";return;
  }
  if(subjects.some(function(item){return item.toLowerCase()===subject.toLowerCase();})){
    status.textContent="This subject already exists.";return;
  }
  subjects.push(subject);
  writeStorage("studyStudio.subjects",subjects);
  field.value="";
  refreshSubjectOptions();
  displaySubjects();
  displayStudyDataList();
  status.textContent=subject+" added.";
}

function removeSubject(index){
  const subject=subjects[index];
  const status=document.getElementById("subjectStatus");
  if(!subject) return;
  if(subjects.length===1){status.textContent="Keep at least one subject for study sessions.";return;}
  if(activeSession && activeSession.subject===subject){
    status.textContent="Finish your active session before removing this subject.";return;
  }
  subjects.splice(index,1);
  writeStorage("studyStudio.subjects",subjects);
  refreshSubjectOptions();
  displaySubjects();
  displayStudyDataList();
  status.textContent=subject+" removed. Previous sessions are kept.";
}

// Optional, explicitly fictional demo history. Dates are relative to today.
function updateSampleButtons(){
  const hasSample=dailyDataList.some(function(item){return item.isSample;});
  document.getElementById("loadSample").disabled=hasSample;
  document.getElementById("removeSample").disabled=!hasSample;
}

function loadSampleSessions(){
  if(dailyDataList.some(function(item){return item.isSample;})) return;
  // Each entry contains days ago, subject index, minutes and a short note.
  const samplePlan=[
    [13,0,85,"HTML structure and semantic elements"],
    [13,1,55,"Wireframe practice"],
    [12,2,70,"Accessibility guidelines"],
    [11,5,45,"English vocabulary review"],
    [11,0,95,"CSS Grid and Flexbox"],
    [10,3,80,"Content strategy notes"],
    [9,1,110,"Responsive design exercise"],
    [9,2,45,"Keyboard navigation testing"],
    [7,0,120,"JavaScript functions and arrays"],
    [7,4,50,"Communication workshop"],
    [6,5,60,"Reading and vocabulary"],
    [5,0,75,"DOM events and form validation"],
    [5,3,50,"Editorial planning"],
    [4,2,90,"Accessibility audit practice"],
    [3,1,80,"User journey mapping"],
    [3,0,45,"Local Storage exercises"],
    [2,5,40,"Language revision"],
    [1,0,105,"Fetch API and JSON"],
    [1,1,60,"Responsive layout refinement"],
    [0,0,90,"Study tracker development"],
    [0,2,45,"Accessibility review"]
  ];
  samplePlan.forEach(function(entry){
    const date=new Date();
    date.setDate(date.getDate()-entry[0]);
    dailyDataList.push({
      dailyDataID:nextID(),measurementDate:dateKey(date),
      subject:subjects.includes(defaultSubjects[entry[1]])?defaultSubjects[entry[1]]:subjects[entry[1]%subjects.length],
      measuredValue:entry[2]*60,notes:"Sample · "+entry[3],mode:"manual",isSample:true
    });
  });
  writeStorage("studyStudio.dailyDataList",dailyDataList);
  refreshSubjectOptions();
  displayDailyDataList();displayStudyDataList();updateSampleButtons();
  document.getElementById("sampleStatus").textContent=samplePlan.length+" sample sessions added.";
}

function removeSampleSessions(){
  dailyDataList=dailyDataList.filter(function(item){return !item.isSample;});
  writeStorage("studyStudio.dailyDataList",dailyDataList);
  refreshSubjectOptions();
  displayDailyDataList();displayStudyDataList();updateSampleButtons();
  document.getElementById("sampleStatus").textContent="Sample sessions removed. Your own sessions are unchanged.";
}
