export const icon=(name:string)=>`<i class="bi bi-${name}" aria-hidden="true"></i>`;
export const escape=(text:string)=>text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
