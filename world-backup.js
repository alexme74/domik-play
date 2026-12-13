// The disk button commits to the current server session.
export function createSaveButton(parent,save,notice){
 const button=parent.ownerDocument.createElement('button');
 button.className='world-backup-button icon-only icon-button';
 button.type='button';button.title='Сохранить мир на сервере';
 button.setAttribute('aria-label',button.title);
 button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h12l4 4v14H3V3h2Zm2 0v6h10V3M7 21v-8h10v8M14 5v2"/></svg>';
 button.onclick=async()=>{
  if(button.disabled)return;
  button.disabled=true;
  try{await save();}
  catch(error){notice(error.message||'Не удалось сохранить мир на сервере.');}
  finally{button.disabled=false;}
 };
 parent.append(button);
 return button;
}
