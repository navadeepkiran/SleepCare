#!/usr/bin/env node
import fs from 'fs';
import path from 'path';

function randomItem(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
function randomDate(daysBack=90){
  const now = Date.now();
  const past = now - Math.floor(Math.random()*daysBack*24*60*60*1000);
  const hour = Math.floor(Math.random()*24);
  const minute = Math.floor(Math.random()*60);
  const d = new Date(past);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

const firstNames = ["Amelia","Liam","Olivia","Noah","Sophia","Jacob","Isabella","Mason","Mia","Ethan","Ava","Lucas","Harper","Benjamin","Evelyn","Elijah","Charlotte","William","Amelia","James","Emma","Henry","Scarlett","Alexander","Grace","Owen","Hazel","Daniel","Luna","Logan","Zoe","Carter","Layla","Wyatt","Nora","Sebastian","Hannah","Leo","Aria","Jack","Ellie","Mateo","Ruby","Isaac","Violet","Theo","Penelope","Miles","Alice"];
const lastNames = ["Clark","Patel","Smith","Johnson","Martinez","Lee","Garcia","Brown","Davis","Wilson","Thompson","Anderson","Young","King","Scott","Wright","Green","Hill","Rivera","Perez","Brooks","Murphy","Cook","Bell","Reed","Cooper","Kelly","Bailey","Morgan","Ramirez","Flores","Sanders","Patterson","Long","Foster","Hughes","Simmons","Butler","Russell","Griffin","Hamilton","Owens","Palmer","West","Porter","Gomez","Bryant"];

const messages = [
  'Slept 5.5 hrs — woke up twice.',
  'Took 40 minutes to fall asleep.',
  'Nightly sleep quality: Poor.',
  'Used sleep aid; groggy in morning.',
  'Slept 7.2 hrs — feeling rested.',
  'Interrupted sleep at 2:15 AM.',
  'Dreams reported; anxiety before bed.',
  'Woke early, unable to return to sleep.',
  'Napped 90 minutes in afternoon.',
  'Sleep latency improving to 20 mins.',
  'Reported snoring; partner disturbed.',
  'Sleep diary: 6 hrs, low quality.',
  'Woke with headache.',
  'Restless legs at night.',
  'Slept 8 hrs; vivid dreams.',
  'Short sleep, felt tired all day.',
  'Fell asleep quickly, woke once.',
  'Night sweats; uncomfortable.',
  'Using relaxation exercises helped.',
  'Interrupted by phone notification.'
];

const responses = [];
for(let i=0;i<50;i++){
  const name = `${randomItem(firstNames)} ${randomItem(lastNames)}`;
  const date = randomDate(60);
  const message = randomItem(messages);
  responses.push({ name, date, message });
}

const out = { responses };
const demoPath = path.resolve(process.cwd(), '..', 'dassprojsprint1', 'response-feed-demo', 'db.json');
fs.mkdirSync(path.dirname(demoPath), { recursive: true });
fs.writeFileSync(demoPath, JSON.stringify(out, null, 2), 'utf8');
console.log('Wrote', responses.length, 'responses to', demoPath);
