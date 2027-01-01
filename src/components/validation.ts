// Keep HTML constraint validation, but show the first error next to its field.
type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
function message(field:Field){
  const v=field.validity;
  if(v.customError) return field.validationMessage;
  if(v.badInput) return '请填写有效的数值';
  if(v.valueMissing) return field instanceof HTMLSelectElement?'请选择一项':'请填写此项';
  if(v.typeMismatch && field.type==='email') return '请填写完整的邮箱地址';
  if(v.tooShort) return '请至少填写 '+field.getAttribute('minlength')+' 个字符';
  if(v.rangeUnderflow) return '不能小于 '+field.getAttribute('min');
  if(v.rangeOverflow) return '不能大于 '+field.getAttribute('max');
  if(v.stepMismatch && field.getAttribute('step')==='1') return '请填写整数';
  return field.title||'请检查填写格式';
}

export function installValidation(){
  let first:Field|undefined;
  let clear=()=>{};
  document.addEventListener('invalid',event=>{
    const field=event.target;
    if(!(field instanceof HTMLInputElement||field instanceof HTMLTextAreaElement||field instanceof HTMLSelectElement))return;
    event.preventDefault();
    if(first)return;
    first=field;
    // A single submit fires one invalid event per field. Wait for the entire batch.
    setTimeout(()=>{
      first=undefined;
      clear();
      if(!field.isConnected||field.validity.valid)return;
      const hint=document.createElement('span');
      hint.className='field-notice';
      hint.setAttribute('role','alert');
      hint.textContent=message(field);
      field.focus({preventScroll:true});
      field.scrollIntoView({block:'nearest',inline:'nearest'});
      const described=field.getAttribute('aria-describedby');
      hint.id='field-notice';
      field.setAttribute('aria-describedby',described?described+' '+hint.id:hint.id);
      const bounds=field.getBoundingClientRect();
      const container=field.closest('dialog')??document.body;
      container.append(hint);
      if(typeof hint.showPopover==='function'){
        hint.popover='manual';
        hint.showPopover();
      }
      hint.style.left=Math.max(8,Math.min(bounds.left,innerWidth-hint.offsetWidth-8))+'px';
      hint.style.top=Math.max(8,bounds.bottom+hint.offsetHeight+10<innerHeight?bounds.bottom+5:bounds.top-hint.offsetHeight-5)+'px';
      const listener=new AbortController();
      const timer=setTimeout(()=>clear(),5000);
      clear=()=>{
        listener.abort();
        clearTimeout(timer);
        hint.remove();
        if(described===null)field.removeAttribute('aria-describedby');
        else field.setAttribute('aria-describedby',described);
        clear=()=>{};
      };
      const opts={signal:listener.signal};
      field.addEventListener('input',clear,opts);
      field.addEventListener('blur',clear,opts);
      field.addEventListener('keydown',e=>{if(e instanceof KeyboardEvent&&e.key==='Escape')clear()},opts);
      window.addEventListener('resize',clear,opts);
      document.addEventListener('scroll',()=>{if(field.getBoundingClientRect().top!==bounds.top)clear()},{...opts,capture:true});
    });
  },true);
}
