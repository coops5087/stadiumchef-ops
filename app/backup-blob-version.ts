import "server-only";
import {get,head,BlobNotFoundError,BlobPreconditionFailedError} from "@vercel/blob";

const access={access:"private" as const};
async function metadata(pathname:string) {
  try {
    const result=await head(pathname);
    if(!result.etag)throw new Error("Storage version unavailable");
    return result;
  }catch(error){
    if(error instanceof BlobNotFoundError)return null;
    throw error;
  }
}
let reportedVersionDifference=false;
// The conditional-write API uses the metadata ETag (head), which can differ
// from the ETag supplied on a download response. Read the origin between
// metadata checks so we never pair an older document with a newer write version.
export async function readBackupBlobForWrite(pathname:string) {
  const before=await metadata(pathname);
  if(!before)return null; // Create-only writes cannot overwrite an existing object.
  const result=await get(pathname,{...access,useCache:false,headers:{"Cache-Control":"no-cache"}});
  if(!result||result.statusCode!==200)throw new BlobPreconditionFailedError();
  // Consume the stream before the second check to bracket the content read.
  const data=await new Response(result.stream).json();
  if(result.blob.etag!==before.etag){
    const after=await metadata(pathname);
    if(after?.etag!==before.etag)throw new BlobPreconditionFailedError();
    if(!reportedVersionDifference){
      console.info("Backup storage: download and write versions differ; using checked metadata version.");
      reportedVersionDifference=true;
    }
  }
  return {data,etag:before.etag};
}
export function pauseBackupRetry(attempt:number){
  return new Promise<void>(resolve=>setTimeout(resolve,Math.min(350,25*2**Math.min(attempt,4))+Math.random()*35));
}
