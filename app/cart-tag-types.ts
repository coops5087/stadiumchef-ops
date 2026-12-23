export const cartDepartments = [
  { id:"suites",name:"Suites",color:"#75a6e8" },
  { id:"catering",name:"Catering",color:"#bd99e3" },
  { id:"concessions",name:"Concessions",color:"#f48b75" },
  { id:"clubs",name:"Clubs",color:"#77c5a1" },
  { id:"press-box",name:"Press Box",color:"#e1c16f" }
] as const;
export function getCartDepartment(id:string){return cartDepartments.find(d=>d.id===id);}
