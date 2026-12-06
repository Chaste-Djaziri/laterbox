// laterbox-web/src/app/api/earn/code/route.ts
import { readBoundedJson, RequestBodyError } from '@/lib/security/bounded-json';
import {NextResponse} from 'next/server';
import {getRequestUser} from '@/lib/billing/server';
import {customizeReferralCode, lookupReferral, referralCodeAllowed} from '@/lib/earn/affiliate';
export const dynamic='force-dynamic';

export async function GET(request:Request) {
  const user=await getRequestUser(request);
  if(!user?.id)return NextResponse.json({error:'Sign in first.'},{status:401,headers:{'Cache-Control':'no-store'}});
  const code=new URL(request.url).searchParams.get('code');
  if(!referralCodeAllowed(code))return NextResponse.json({available:false,reason:'Use 8–32 lowercase letters, numbers, underscores or hyphens.'},{headers:{'Cache-Control':'no-store'}});
  try {
    const existing=await lookupReferral(code);
    return NextResponse.json({available:!existing||existing.user_id===user.id,
      ownCode:existing?.user_id===user.id},{headers:{'Cache-Control':'no-store'}});
  }catch {
    return NextResponse.json({error:'Could not check code availability.'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
export async function PATCH(request:Request) {
  const user=await getRequestUser(request);
  if(!user?.id)return NextResponse.json({error:'Sign in first.'},{status:401,headers:{'Cache-Control':'no-store'}});
  let body:{code?:unknown};
  try{body=await readBoundedJson(request,4096) as typeof body;}catch(error){return NextResponse.json({error:'Invalid JSON.'},{status:error instanceof RequestBodyError?error.status:400,headers:{'Cache-Control':'no-store'}});}
  try{
    const result=await customizeReferralCode(user.id,body.code);
    return NextResponse.json(result,{status:result.status,headers:{'Cache-Control':'no-store'}});
  }catch{
    return NextResponse.json({error:'Could not update your code.'},{status:503});
  }
}
