export const cartDepartments = [
  { id:"suites",name:"Suites",color:"#67c8ef" },
  { id:"catering",name:"Catering",color:"#f45ca5" },
  { id:"concessions",name:"Concessions",color:"#ffdf00" },
  { id:"clubs",name:"Clubs",color:"#4ccb78" },
  { id:"press-box",name:"Press Box",color:"#c5cbd0" }
] as const;
export function getCartDepartment(id:string){return cartDepartments.find(d=>d.id===id);}
