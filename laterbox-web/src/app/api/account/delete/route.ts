import { getBillingAdminClient, getRequestUser } from '@/lib/billing/server';
import { deleteApplicationAccount } from '@/lib/auth/delete-account';

const noStore = { 'Cache-Control': 'private, no-store' };

export async function POST(request: Request) {
  try {
    const user = await getRequestUser(request);
    if (!user?.id) return Response.json({ error: 'Invalid or expired session.' }, { status: 401, headers: noStore });

    const admin = getBillingAdminClient();
    const { data: owners, error: ownerError } = await admin
      .from('platform_roles')
      .select('user_id')
      .eq('role', 'owner');
    if (ownerError) {
      return Response.json({ error: 'Account deletion could not verify platform ownership.' }, { status: 503, headers: noStore });
    }
    const isOwner = (owners ?? []).some((row) => row.user_id === user.id);
    const otherOwners = (owners ?? []).filter((row) => row.user_id !== user.id);
    if (isOwner && otherOwners.length === 0) {
      return Response.json(
        { error: 'The sole platform owner cannot self-delete. Transfer ownership first.' },
        { status: 409, headers: noStore },
      );
    }

    await deleteApplicationAccount(user.id);
    return Response.json({ success: true }, { headers: noStore });
  } catch {
    return Response.json({ error: 'Account deletion could not finish. Cleanup can be retried.' }, { status: 503, headers: noStore });
  }
}
