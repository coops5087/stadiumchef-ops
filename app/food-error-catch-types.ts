export const FOOD_CATCH_PATH="/food-safety/food-error-catch";
export const FOOD_CATCH_API="/api/food-error-catches";
export const MAX_CATCH_PHOTO=1_000_000;
export type CatchInput={id:string;name:string;location:string;description:string};
export type FoodCatch=CatchInput & {createdAt:string;photo:boolean};
export const catchId=(x:unknown):x is string=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
export function catchStamp(iso:string){
 return new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date(iso))+" ET";
}
export const catchRef=(id:string)=>"FEC-"+id.slice(0,8).toUpperCase();
