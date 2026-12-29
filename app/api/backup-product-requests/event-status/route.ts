import {NextResponse} from "next/server";
import {publicBackupEvent} from "../../../backup-event-store";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"};
export async function GET(){
  try{return NextResponse.json({event:await publicBackupEvent()},{headers});}
  catch{return NextResponse.json({error:"Unable to check event status. Try refreshing."},{status:503,headers});}
}
