import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function validReleaseVersion(value) {
  if(typeof value !== 'string'||!/^\d{4}\.\d{2}\.\d{2}\.[1-9]\d*$/.test(value))return false;
  const [y,m,d,n]=value.split('.').map(Number),date=new Date(Date.UTC(y,m-1,d));
  return Number.isSafeInteger(n)&&date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d;
}
export function allocateReleaseVersion(date, previous) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!validReleaseVersion(date.replaceAll('-','.')+'.1'))throw Error('Invalid publication date');
  const day=date.replaceAll('-','.');
  if(previous!==null&&!validReleaseVersion(previous?.version))throw Error('Previous publication identity must be verified; use first only for an unversioned predecessor');
  const priorDay=previous?.version.split('.').slice(0,3).join('.');
  if(priorDay&&day<priorDay)throw Error('Rollback reuses its original identity; do not allocate an earlier date');
  const next=priorDay===day?Number(previous.version.split('.')[3])+1:1;
  const version=day+'.'+next;if(!validReleaseVersion(version))throw Error('Invalid publication sequence');return{schema:1,version};
}
// Explicit publication preparation, never called by a build or browser startup.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2),get=name=>{const at=args.indexOf(name);return at>=0?args[at+1]:null;},date=get('--date'),previousFile=get('--previous');
 if(!date||(!previousFile&&!args.includes('--first')))throw Error('Provide --date and either --previous verified.json or --first');
 const previous=previousFile?JSON.parse(await readFile(previousFile,'utf8')):null;
 const output=resolve(get('--output')??'release-version.json');
 await writeFile(output,JSON.stringify(allocateReleaseVersion(date,previous),null,2)+'\n');
 console.log('Publication version allocated once in '+output+'. Rebuilds must reuse this file; rollback reuses the old artifact.');
}
