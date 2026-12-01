// Clipboard API requires HTTPS; local-network HTTP needs a selection fallback.
export async function copyText(text:string):Promise<boolean>{
 try{if(navigator.clipboard){await navigator.clipboard.writeText(text);return true;}}catch{}
 const previous=document.activeElement as HTMLElement|null,field=document.createElement('textarea');
 field.value=text;field.setAttribute('readonly','');field.style.cssText='position:fixed;left:-9999px;top:0';document.body.append(field);
 try{field.select();return document.execCommand('copy');}catch{return false;}
 finally{field.remove();previous?.focus({preventScroll:true});}
}
