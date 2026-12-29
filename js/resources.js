/* External services - HTTP GET, Fetch API, async/await, JSON and try/catch. */
let dictionaryEntry=null;
let foundTopics=[];
let savedWords=[];
let savedTopics=[];
let weatherRequest=0;
let dictionaryRequest=0;
let topicRequest=0;

// Starter entries are fictional bookmarks, with original short summaries.
const sampleWords=[
  {word:"meticulous",partOfSpeech:"adjective",definition:"Very careful about small details.",isSample:true},
  {word:"nuance",partOfSpeech:"noun",definition:"A subtle difference in meaning, expression or feeling.",isSample:true},
  {word:"coherent",partOfSpeech:"adjective",definition:"Clear, logical and well organised.",isSample:true},
  {word:"articulate",partOfSpeech:"adjective",definition:"Able to express ideas clearly and effectively.",isSample:true},
  {word:"synthesis",partOfSpeech:"noun",definition:"The combination of ideas or information into a unified whole.",isSample:true}
];
const sampleTopics=[
  {title:"Information architecture",extract:"Organising information so people can find, understand and navigate it easily.",isSample:true},
  {title:"Responsive web design",extract:"Designing websites that adapt their layout to different screens and devices.",isSample:true},
  {title:"Web accessibility",extract:"Designing websites and online content so people with different abilities can use them.",isSample:true}
];

function displaySavedResources(){
  // Store the initial examples once. An empty saved list stays empty.
  savedWords=readStorage("studyStudio.savedWords",sampleWords.slice());
  savedTopics=readStorage("studyStudio.savedTopics",sampleTopics.slice());
  writeStorage("studyStudio.savedWords",savedWords);
  writeStorage("studyStudio.savedTopics",savedTopics);
  displaySavedWords();
  displaySavedTopics();
}

// Browser geolocation requires the user's permission. This promise is only
// called if automatic location is explicitly chosen in Settings.
function getCurrentCoordinates(){
  return new Promise(function(resolve,reject){
    if(!navigator.geolocation){reject({code:0,message:"Location is not supported"});return;}
    // Browser timeout may not include time spent waiting for permission.
    // Always stop waiting after eight seconds, even if the browser never replies.
    const timeout=setTimeout(function(){
      reject({code:3,message:"Location request timed out"});
    },8000);
    try{
      navigator.geolocation.getCurrentPosition(function(position){
        clearTimeout(timeout);
        // Approximate to two decimal places. Do not retain coordinates in storage.
        resolve({latitude:Number(position.coords.latitude.toFixed(2)),longitude:Number(position.coords.longitude.toFixed(2))});
      },function(error){
        clearTimeout(timeout);
        reject(error);
      },{enableHighAccuracy:false,timeout:7000,maximumAge:300000});
    }catch(error){
      clearTimeout(timeout);
      reject(error);
    }
  });
}

function locationErrorMessage(error){
  if(error.code===1)return "Location permission denied. Allow location in your browser.";
  if(error.code===2)return "Device location unavailable.";
  if(error.code===3)return "Location request timed out.";
  return "Automatic location unavailable in this browser.";
}

// Forward geocoding: a city name becomes geographic coordinates.
async function findCity(cityName){
  const response=await fetch("https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(cityName)+"&count=1&language=en&format=json");
  if(!response.ok) throw new Error("City search failed");
  const data=await response.json();
  if(!data.results || data.results.length===0) throw new Error("City not found");
  return data.results[0];
}

// Reverse geocoding: coordinates become a readable city name.
async function findLocationName(coordinates){
  const url="https://api.bigdatacloud.net/data/reverse-geocode-client?latitude="+coordinates.latitude+"&longitude="+coordinates.longitude+"&localityLanguage=en";
  const response=await fetch(url);
  if(!response.ok) throw new Error("City name unavailable");
  const data=await response.json();
  const name=data.city || data.locality;
  if(!name) throw new Error("City name unavailable");
  return {name:name,country:data.countryName||""};
}

async function loadWeather(){
  const request=++weatherRequest;
  const settings={city:preferences.city,locationMode:preferences.locationMode};
  const status=document.getElementById("weatherStatus");
  const notice=document.getElementById("weatherNotice");
  const locationSource=document.getElementById("locationSource");
  status.textContent="Loading weather…";
  notice.hidden=true;
  notice.textContent="";
  locationSource.hidden=true;
  document.getElementById("weatherCity").textContent=settings.city;
  document.getElementById("weatherTemp").textContent="—°C";
  document.getElementById("weatherRange").textContent="";
  try{
    let city;
    if(settings.locationMode==="auto"){
      status.textContent="Finding your location…";
      try{
        const coordinates=await getCurrentCoordinates();
        // Another request may have replaced this one during the permission prompt.
        if(request!==weatherRequest)return;
        city={latitude:coordinates.latitude,longitude:coordinates.longitude,name:"Current location",country:""};
        try{
          status.textContent="Finding your city…";
          const place=await findLocationName(coordinates);
          if(request!==weatherRequest)return;
          city.name=place.name;
          city.country=place.country;
          locationSource.hidden=false;
        }catch(error){
          if(request!==weatherRequest)return;
          // Even if reverse geocoding fails, local weather still works.
          console.warn("Local city name unavailable",error);
        }
      }catch(error){
        if(request!==weatherRequest)return;
        notice.textContent=locationErrorMessage(error)+" Showing your fallback city.";
        status.textContent="Loading fallback weather…";
        notice.hidden=false;
        city=await findCity(settings.city);
      }
    }else{
      city=await findCity(settings.city);
    }
    if(request!==weatherRequest)return;

    const weatherURL="https://api.open-meteo.com/v1/forecast?latitude="+city.latitude+"&longitude="+city.longitude+"&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1";
    const weatherResponse=await fetch(weatherURL);
    if(!weatherResponse.ok) throw new Error("Weather unavailable");
    const weatherData=await weatherResponse.json();
    if(request!==weatherRequest) return;
    if(!weatherData.current || !weatherData.daily) throw new Error("Invalid weather response");
    const conditions=weatherDescription(weatherData.current.weather_code);
    document.getElementById("weatherCity").textContent=city.name+(city.country?", "+city.country:"");
    document.getElementById("weatherTemp").textContent=Math.round(weatherData.current.temperature_2m)+"°C";
    document.getElementById("weatherIcon").innerHTML=weatherIcons[conditions.icon];
    status.textContent=conditions.label;
    document.getElementById("weatherRange").textContent="H: "+Math.round(weatherData.daily.temperature_2m_max[0])+"° · L: "+Math.round(weatherData.daily.temperature_2m_min[0])+"°";

  }catch(error){
    if(request!==weatherRequest)return;
    console.error(error);
    status.textContent="Weather unavailable. Check your city or connection, then refresh.";
  }
}
// A consistent set of local SVG weather icons. Only predefined markup is used.
const weatherIcons={
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
  partlyCloudy:'<path d="M15 5a4.5 4.5 0 0 0-5.8 4.5M14 2v1.5M20 5l-1.2 1.2M21 10h-2M8 3l1.5 1.5M5 8h2"/><path d="M6 20a4 4 0 1 1 1-7.9A5 5 0 0 1 16.5 14 3 3 0 1 1 18 20z"/>',
  cloud:'<path d="M6 17a4 4 0 1 1 1-7.9 6 6 0 0 1 11.5 1.8A3.1 3.1 0 0 1 18 17z"/>',
  fog:'<path d="M5 12a3.5 3.5 0 1 1 2-6.4 5.2 5.2 0 0 1 9.8 1.9A2.5 2.5 0 1 1 18 12M4 16h16M6 20h12"/>',
  snow:'<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9 5l3 3 3-3M9 19l3-3 3 3M5 11l4-1-1-4M19 13l-4 1 1 4M5 13l4 1-1 4M19 11l-4-1 1-4"/>',
  rain:'<path d="M6 15a4 4 0 1 1 1-7.9 6 6 0 0 1 11.5 1.8A3.1 3.1 0 0 1 18 15zM8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  storm:'<path d="M6 14a4 4 0 1 1 1-7.9 6 6 0 0 1 11.5 1.8A3.1 3.1 0 0 1 18 14h-3M12 12l-3 5h4l-3 5"/>'
};
function weatherDescription(code){
  if(code===0)return {label:"Clear sky",icon:"sun"};
  if(code===1||code===2)return {label:"Partly cloudy",icon:"partlyCloudy"};
  if(code===3)return {label:"Overcast",icon:"cloud"};
  if(code===45||code===48)return {label:"Fog",icon:"fog"};
  if(code>=71&&code<=77||code===85||code===86)return {label:"Snow",icon:"snow"};
  if(code>=95)return {label:"Thunderstorm",icon:"storm"};
  return {label:"Rain or drizzle",icon:"rain"};
}

async function searchDictionary(event){
  if(event)event.preventDefault();
  const word=document.getElementById("dictionaryWord").value.trim();
  if(!word)return;
  const request=++dictionaryRequest;
  const status=document.getElementById("dictionaryStatus");
  const result=document.getElementById("dictionaryResult");
  status.textContent="Searching…";result.hidden=true;dictionaryEntry=null;
  try{
    const response=await fetch("https://api.dictionaryapi.dev/api/v2/entries/en/"+encodeURIComponent(word));
    if(response.status===404)throw new Error("Word not found");
    if(!response.ok)throw new Error("Dictionary unavailable");
    const data=await response.json();
    if(request!==dictionaryRequest)return;
    if(!Array.isArray(data)||!data[0]||!data[0].meanings||!data[0].meanings.length)throw new Error("No definition available");
    const entry=data[0];
    const meaning=entry.meanings[0];
    if(!meaning.definitions || !meaning.definitions.length || !meaning.definitions[0].definition) throw new Error("No definition available");
    const definition=meaning.definitions[0];
    dictionaryEntry={word:entry.word,phonetic:entry.phonetic||"",partOfSpeech:meaning.partOfSpeech||"",definition:definition.definition,example:definition.example||""};
    let audioURL="";
    (entry.phonetics||[]).forEach(function(item){if(!audioURL&&typeof item.audio==="string"&&item.audio.startsWith("https://"))audioURL=item.audio;});
    let codeHTML=`<h2 class="word-title">${escapeHTML(dictionaryEntry.word)}</h2><p class="secondary">${escapeHTML(dictionaryEntry.phonetic)} · ${escapeHTML(dictionaryEntry.partOfSpeech)}</p><p>${escapeHTML(dictionaryEntry.definition)}</p>`;
    if(dictionaryEntry.example)codeHTML+=`<p><em>${escapeHTML(dictionaryEntry.example)}</em></p>`;
    if(audioURL)codeHTML+=`<p><audio controls preload="none" src="${escapeHTML(audioURL)}"></audio></p>`;
    codeHTML+='<button type="button" class="primary" onclick="saveWord()">Save word</button>';
    result.textContent="";result.insertAdjacentHTML("beforeend",codeHTML);result.hidden=false;status.textContent="";
  }catch(error){
    if(request!==dictionaryRequest)return;console.error(error);status.textContent=error.message==="Word not found"?"No definition found. Try another word.":"Dictionary unavailable. Please try again.";
  }
}
function saveWord(){
  if(!dictionaryEntry)return;
  if(!savedWords.some(function(item){return item.word.toLowerCase()===dictionaryEntry.word.toLowerCase();})){
    savedWords.push(dictionaryEntry);writeStorage("studyStudio.savedWords",savedWords);displaySavedWords();
  }
  document.getElementById("dictionaryStatus").textContent="Word saved to vocabulary.";
}
function displaySavedWords(){
  const target=document.getElementById("savedWords");target.textContent="";
  let codeHTML="";
  savedWords.forEach(function(item,index){
    codeHTML+=`<div class="resource-row"><h3>${escapeHTML(item.word)}</h3><p class="secondary">${escapeHTML(item.partOfSpeech)}${item.phonetic?" · "+escapeHTML(item.phonetic):""}${item.isSample?" · Sample":""}</p><p>${escapeHTML(item.definition)}</p><button type="button" onclick="removeWord(${index})">Remove</button></div>`;
  });
  target.insertAdjacentHTML("beforeend",codeHTML||'<p class="secondary">Your saved vocabulary will appear here.</p>');
}
function removeWord(index){
  savedWords.splice(index,1);writeStorage("studyStudio.savedWords",savedWords);displaySavedWords();
}
// Clear the temporary search, not the user's saved topics.
function resetTopicSearch(clearQuery=true){
  ++topicRequest; // Ignore an earlier request that is still in progress.
  foundTopics=[];
  document.getElementById("topicResults").textContent="";
  document.getElementById("topicStatus").textContent="";
  if(clearQuery) document.getElementById("topicQuery").value="";
}

function searchFromOverview(event){
  event.preventDefault();
  const query=document.getElementById("quickTopic").value;
  showPage("explore");
  location.hash="explore";
  document.getElementById("topicQuery").value=query;
  return searchTopics();
}
async function searchTopics(event){
  if(event)event.preventDefault();
  const query=document.getElementById("topicQuery").value.trim();
  if(!query){resetTopicSearch(false);return;}
  const request=++topicRequest;
  const status=document.getElementById("topicStatus");
  const result=document.getElementById("topicResults");
  status.textContent="Searching Wikipedia…";result.textContent="";foundTopics=[];
  try{
    const url="https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrnamespace=0&gsrlimit=6&gsrsearch="+encodeURIComponent(query)+"&prop=extracts&exintro=1&explaintext=1&exsentences=2&format=json&origin=*";
    const response=await fetch(url);
    if(!response.ok)throw new Error("Search unavailable");
    const data=await response.json();
    if(request!==topicRequest)return;
    if(data.error)throw new Error(data.error.info);
    if(!data.query||!data.query.pages){status.textContent="No topics found.";return;}
    foundTopics=Object.values(data.query.pages).sort(function(a,b){return a.index-b.index;});
    if(foundTopics.length===0){status.textContent="No topics found.";return;}

    // Generate the API results table using the same method as the study history.
    let codeHTML='<table class="topic-table"><thead><tr><th scope="col">Topic</th><th scope="col">Summary</th><th scope="col">Actions</th></tr></thead><tbody>';
    foundTopics.forEach(function(item,index){
      codeHTML+=`<tr><th scope="row">${escapeHTML(item.title)}</th><td>${escapeHTML(item.extract||"Read the full article for more information.")}</td><td><a href="https://en.wikipedia.org/?curid=${Number(item.pageid)}" target="_blank" rel="noopener">Read article ↗</a><button type="button" onclick="saveTopic(${index})">Save topic</button></td></tr>`;
    });
    codeHTML+="</tbody></table>";
    result.insertAdjacentHTML("beforeend",codeHTML);
    status.textContent=foundTopics.length+" results";
  }catch(error){if(request!==topicRequest)return;console.error(error);status.textContent="Topic search is currently unavailable. Try again.";}
}
function saveTopic(index){
  const item=foundTopics[index];if(!item)return;
  if(!savedTopics.some(function(saved){return saved.pageid===item.pageid || saved.title===item.title;})){
    savedTopics.push({pageid:item.pageid,title:item.title,extract:item.extract||""});
    writeStorage("studyStudio.savedTopics",savedTopics);displaySavedTopics();
  }
  document.getElementById("topicStatus").textContent="Topic saved.";
}
function displaySavedTopics(){
  const target=document.getElementById("savedTopics");target.textContent="";
  let codeHTML="";
  savedTopics.forEach(function(item,index){
    const url=item.pageid?"https://en.wikipedia.org/?curid="+Number(item.pageid):"https://en.wikipedia.org/wiki/"+encodeURIComponent(item.title.replace(/ /g,"_"));
    codeHTML+=`<div class="resource-row"><h3>${escapeHTML(item.title)}</h3>${item.isSample?'<p class="secondary small">Sample topic</p>':""}<p>${escapeHTML(item.extract)}</p><a href="${escapeHTML(url)}" target="_blank" rel="noopener">Read article ↗</a><br><button type="button" onclick="removeTopic(${index})">Remove</button></div>`;
  });
  target.insertAdjacentHTML("beforeend",codeHTML||'<p class="secondary">Your saved topics will appear here.</p>');
}
function removeTopic(index){
  savedTopics.splice(index,1);writeStorage("studyStudio.savedTopics",savedTopics);displaySavedTopics();
}
