import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Archive, ArrowLeft, CircleCheck, HandCoins, LogOut, Pencil, Plus, Receipt, ShieldCheck, Trash2, UserMinus, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useBalances, useBills, useDeleteBill, useDeleteGroup, useGroup, useMakeAdmin, useRemoveMember, useRenameGroup, useReopenGroup } from '@/api/groups';
import { usePendingSettlements, useSettlements } from '@/api/settlements';
import BillDialog from '@/components/groups/BillDialog';
import { AddMemberDialog } from '@/components/groups/GroupDialogs';
import { FormError } from '@/components/form-dialog';
import { LoadMore } from '@/components/load-more';
import { PageHeader, SectionTitle } from '@/components/page-header';
import { PersonAvatar } from '@/components/person-avatar';
import { RenameDialog } from '@/components/rename-dialog';
import { RowMenu } from '@/components/row-menu';
import RecordPaymentDialog from '@/components/settlements/RecordPaymentDialog';
import { SettlementActions } from '@/components/settlements/SettlementActions';
import { SettlementRow } from '@/components/settlements/SettlementRow';
import { EmptyState, QueryView } from '@/components/states';
import ConfirmationDialog from '@/components/ui/ConfirmationDialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useUser } from '@/context/AuthContext';
import { formatDay, formatMoney, personName, sumMoney } from '@/lib/format';
import { GROUP_TYPES } from '@/lib/labels';
import { cn } from '@/lib/utils';
import type { Bill, Group, Member, Person } from '@/types';

const LIST = 'divide-y rounded-xl bg-card ring-1 ring-border';

export default function GroupDetailsPage() {
    const { id = '' } = useParams<{ id: string }>();
    const group = useGroup(id);

    return (
        <>
            <Button variant="ghost" size="sm" asChild className="mb-2 -ml-3"><Link to="/groups"><ArrowLeft aria-hidden /> All groups</Link></Button>
            <QueryView query={group} data={group.data}>
                {/* The key starts every group fresh, so an open dialog can't carry over to another one. */}
                {(data) => <GroupView key={data.id} group={data} />}
            </QueryView>
        </>
    );
}

type OpenDialog = { kind: 'bill'; bill?: Bill } | { kind: 'member' | 'rename' | 'deleteGroup' | 'leave' } | { kind: 'remove' | 'makeAdmin'; member: Member } | { kind: 'pay'; payeeId?: string; amount?: number } | { kind: 'delete'; bill: Bill } | null;

function GroupView({ group }: { group: Group }) {
    const [dialog, setDialog] = useState<OpenDialog>(null);
    const navigate = useNavigate();
    const isAdmin = useIsAdmin(group);
    const rename = useRenameGroup(group.id);
    const removeGroup = useDeleteGroup();
    const removeBill = useDeleteBill();
    const removeMember = useRemoveMember(group.id);
    const makeAdmin = useMakeAdmin(group.id);
    const user = useUser();
    const me = group.members.find((m) => m.userId === user.id);
    const close = () => setDialog(null);
    const isArchived = group.status === 'ARCHIVED';
    const people = group.members.length;

    return (
        <>
            <PageHeader title={group.name} description={`${GROUP_TYPES[group.type]} · ${people} ${people === 1 ? 'member' : 'members'}`}>
                {!isArchived && (
                    <>
                        <Button variant="outline" onClick={() => setDialog({ kind: 'member' })}><UserPlus aria-hidden /> Add member</Button>
                        <Button onClick={() => setDialog({ kind: 'bill' })}><Plus aria-hidden /> Add bill</Button>
                        <div className="flex-none!">
                            <RowMenu
                                label="Group options"
                                actions={[
                                    ...(isAdmin ? [{ name: 'Rename', icon: <Pencil />, onSelect: () => setDialog({ kind: 'rename' }) }] : []),
                                    ...(people > 1 ? [{ name: 'Leave group', icon: <LogOut />, onSelect: () => setDialog({ kind: 'leave' }) }] : []),
                                    ...(isAdmin ? [{ name: 'Delete', icon: <Trash2 />, onSelect: () => setDialog({ kind: 'deleteGroup' }), destructive: true }] : []),
                                ]}
                            />
                        </div>
                    </>
                )}
            </PageHeader>
            {isArchived && <ArchivedNotice group={group} isAdmin={isAdmin} />}

            <Tabs defaultValue="bills">
                <TabsList className="mb-2 w-full sm:w-80">
                    <TabsTrigger value="bills">Bills</TabsTrigger>
                    <TabsTrigger value="balances">Balances</TabsTrigger>
                    <TabsTrigger value="payments">Payments</TabsTrigger>
                </TabsList>
                <TabsContent value="bills">
                    <Bills group={group} onAdd={() => setDialog({ kind: 'bill' })} onEdit={(bill) => setDialog({ kind: 'bill', bill })} onDelete={(bill) => setDialog({ kind: 'delete', bill })} />
                </TabsContent>
                <TabsContent value="balances">
                    <BalancesView
                        group={group}
                        onPay={(payeeId, amount) => setDialog({ kind: 'pay', payeeId, amount })}
                        onRemove={(member) => setDialog({ kind: 'remove', member })}
                        onMakeAdmin={(member) => setDialog({ kind: 'makeAdmin', member })}
                    />
                </TabsContent>
                <TabsContent value="payments">
                    <Payments group={group} onPay={() => setDialog({ kind: 'pay' })} />
                </TabsContent>
            </Tabs>

            {dialog?.kind === 'rename' && <RenameDialog title="Rename group" name={group.name} mutation={rename} onClose={close} />}
            {dialog?.kind === 'deleteGroup' && (
                <ConfirmationDialog
                    title={`Delete ${group.name}?`}
                    message="Everyone must be settled up first. The bills stay readable for all members, and you can reopen the group at any time. A group without any bills or payments is deleted for good."
                    confirmText="Delete group"
                    successMessage={({ result }) => (result === 'DELETED' ? 'Group deleted' : 'Group archived')}
                    mutation={removeGroup}
                    variables={group.id}
                    onClose={close}
                    onDone={({ result }) => result === 'DELETED' && navigate('/groups', { replace: true })}
                />
            )}
            {dialog?.kind === 'leave' && me && (
                <ConfirmationDialog
                    title={`Leave ${group.name}?`}
                    message="You must be settled up first. You can't open this group afterwards, unless a member adds you again. The bills you shared stay in it."
                    confirmText="Leave group"
                    successMessage="You left the group"
                    mutation={removeMember}
                    variables={me.id}
                    onClose={close}
                    onDone={() => navigate('/groups', { replace: true })}
                />
            )}
            {dialog?.kind === 'remove' && (
                <ConfirmationDialog
                    title={`Remove ${personName(dialog.member.user)}?`}
                    message="They must be settled up first. They can't open this group afterwards, unless a member adds them again. The bills they shared stay in it."
                    confirmText="Remove"
                    successMessage={`${personName(dialog.member.user)} was removed`}
                    mutation={removeMember}
                    variables={dialog.member.id}
                    onClose={close}
                />
            )}
            {dialog?.kind === 'makeAdmin' && (
                <ConfirmationDialog
                    title={`Make ${personName(dialog.member.user)} the admin?`}
                    message="A group has one admin, so you become a normal member. Only the new admin can then rename or delete the group, or remove people."
                    confirmText="Make admin"
                    successMessage={`${personName(dialog.member.user)} is now the admin`}
                    mutation={makeAdmin}
                    variables={dialog.member.id}
                    onClose={close}
                />
            )}
            {dialog?.kind === 'member' && <AddMemberDialog groupId={group.id} onClose={close} />}
            {dialog?.kind === 'bill' && <BillDialog group={group} bill={dialog.bill} onClose={close} />}
            {dialog?.kind === 'pay' && <RecordPaymentDialog groupId={group.id} payeeId={dialog.payeeId} amount={dialog.amount} onClose={close} />}
            {dialog?.kind === 'delete' && (
                <ConfirmationDialog
                    title="Delete this bill?"
                    message={`${dialog.bill.description}, ${formatMoney(dialog.bill.amount, group.currency)}. Everyone's balance changes, and money paid from your wallet goes back into it.`}
                    confirmText="Delete bill"
                    successMessage="Bill deleted"
                    mutation={removeBill}
                    variables={dialog.bill.id}
                    onClose={close}
                />
            )}
        </>
    );
}

function useIsAdmin(group: Group) {
    const user = useUser();
    return group.members.some((m) => m.userId === user.id && m.role === 'ADMIN');
}

function ArchivedNotice({ group, isAdmin }: { group: Group; isAdmin: boolean }) {
    const reopen = useReopenGroup();
    return (
        <div className="mb-5 space-y-2">
            <Alert>
                <Archive />
                <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                    This group is archived. You can read everything, but nothing can change.{!isAdmin && ' Its admin can reopen it.'}
                    {isAdmin && (
                        <Button variant="outline" disabled={reopen.isPending} onClick={() => reopen.mutate(group.id, { onSuccess: () => toast.success('Group reopened') })}>Reopen group</Button>
                    )}
                </AlertDescription>
            </Alert>
            <FormError error={reopen.error} />
        </div>
    );
}

interface BillsProps {
    group: Group;
    onAdd: () => void;
    onEdit: (bill: Bill) => void;
    onDelete: (bill: Bill) => void;
}

function Bills({ group, onAdd, onEdit, onDelete }: BillsProps) {
    const user = useUser();
    const bills = useBills(group.id);
    const me = group.members.find((m) => m.userId === user.id);

    return (
        <QueryView query={bills} data={bills.items}>
            {(items) => items.length === 0 ? (
                <EmptyState icon={Receipt} title="No bills yet" description={group.members.length === 1 ? 'Add the other people first. Then new bills are split between everyone.' : 'Add the first bill and it is split between everyone.'}>
                    {group.status === 'ACTIVE' && <Button onClick={onAdd}>Add bill</Button>}
                </EmptyState>
            ) : (
                <>
                    <ul className={LIST}>
                        {items.map((bill) => {
                            const myShare = bill.splits.find((s) => s.memberId === me?.id)?.amountOwed ?? 0;
                            return (
                                <li key={bill.id} className="flex min-h-16 items-center gap-3 py-2.5 pr-2 pl-4">
                                    <div className="min-w-0 flex-1">
                                        <p className="line-clamp-2 font-medium wrap-anywhere">{bill.description}</p>
                                        <p className="text-sm text-muted-foreground">
                                            {bill.payer.userId === user.id ? 'You' : personName(bill.payer.user)} paid · {formatDay(bill.date)}
                                        </p>
                                    </div>
                                    <div className="max-w-3/5 shrink-0 text-right tabular-nums">
                                        <p className="font-medium">{formatMoney(bill.amount, group.currency)}</p>
                                        <p className="text-sm text-muted-foreground">Your share {formatMoney(myShare, group.currency)}</p>
                                    </div>
                                    {/* Only the person who added a bill can change it. */}
                                    {bill.createdById === user.id && group.status === 'ACTIVE' ? (
                                        <RowMenu
                                            label={`Options for ${bill.description}`}
                                            actions={[
                                                { name: 'Edit', icon: <Pencil />, onSelect: () => onEdit(bill) },
                                                { name: 'Delete', icon: <Trash2 />, onSelect: () => onDelete(bill), destructive: true },
                                            ]}
                                        />
                                    ) : <span className="w-11 shrink-0 pointer-fine:w-9" />}
                                </li>
                            );
                        })}
                    </ul>
                    <LoadMore list={bills} />
                </>
            )}
        </QueryView>
    );
}

interface BalancesViewProps {
    group: Group;
    onPay: (payeeId: string, amount: number) => void;
    onRemove: (member: Member) => void;
    onMakeAdmin: (member: Member) => void;
}

function BalancesView({ group, onPay, onRemove, onMakeAdmin }: BalancesViewProps) {
    const user = useUser();
    const canManage = useIsAdmin(group) && group.status === 'ACTIVE' && group.members.length > 1;
    const balances = useBalances(group.id);
    const pending = usePendingSettlements().data ?? [];
    const name = (person: Person) => (person.id === user.id ? 'You' : personName(person));

    return (
        <QueryView query={balances} data={balances.data}>
            {({ balances: rows, suggestedPayments }) => (
                <div className="space-y-6">
                    <section>
                        <SectionTitle>Who pays whom</SectionTitle>
                        {suggestedPayments.length === 0 ? (
                            <EmptyState icon={CircleCheck} title="All settled up" description="Nobody owes anything in this group." />
                        ) : (
                            <ul className={LIST}>
                                {suggestedPayments.map((p) => {
                                    const isMine = p.fromUser.id === user.id;
                                    // Not counted until approved, so say it here. Otherwise it's easy to pay twice.
                                    const waiting = isMine ? sumMoney(pending.filter((s) => s.payer.id === p.fromId && s.payee.id === p.toId).map((s) => s.amount)) : 0;
                                    return (
                                        <li key={`${p.fromId}-${p.toId}`} className="flex min-h-16 flex-wrap items-center gap-3 px-4 py-3">
                                            <PersonAvatar person={isMine ? p.toUser : p.fromUser} />
                                            <div className="min-w-0 flex-1">
                                                <p className="font-medium wrap-anywhere">{name(p.fromUser)} {isMine ? 'owe' : 'owes'} {p.toUser.id === user.id ? 'you' : personName(p.toUser)}</p>
                                                {waiting > 0 && <p className="text-sm text-muted-foreground">{formatMoney(waiting, group.currency)} is waiting for approval</p>}
                                            </div>
                                            <p className="font-semibold tabular-nums">{formatMoney(p.amount, group.currency)}</p>
                                            {isMine && waiting < p.amount && (
                                                <Button className="max-sm:w-full" onClick={() => onPay(p.toId, sumMoney([p.amount, -waiting]))}>Record payment</Button>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>
                    <section>
                        <SectionTitle>Members</SectionTitle>
                        <ul className={LIST}>
                            {rows.map(({ memberId, user: person, amount }) => {
                                const member = group.members.find((m) => m.id === memberId);
                                return (
                                    <li key={memberId} className={cn('flex min-h-16 items-center gap-3 px-4 py-2.5', canManage && 'pr-2')}>
                                        <PersonAvatar person={person} />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-medium">{name(person)}</p>
                                            <p className="truncate text-sm text-muted-foreground">{member?.role === 'ADMIN' && 'Admin · '}@{person.username}</p>
                                        </div>
                                        <p className="shrink-0 text-right text-sm text-muted-foreground">
                                            {amount === 0 ? 'Settled' : amount > 0 ? 'Gets back' : person.id === user.id ? 'Owe' : 'Owes'}
                                            {amount !== 0 && <span className="block text-base font-medium text-foreground tabular-nums">{formatMoney(Math.abs(amount), group.currency)}</span>}
                                        </p>
                                        {canManage && (member && person.id !== user.id ? (
                                            <RowMenu
                                                label={`Options for ${personName(person)}`}
                                                actions={[
                                                    { name: 'Make admin', icon: <ShieldCheck />, onSelect: () => onMakeAdmin(member) },
                                                    { name: 'Remove', icon: <UserMinus />, onSelect: () => onRemove(member), destructive: true },
                                                ]}
                                            />
                                        ) : <span className="w-11 shrink-0 pointer-fine:w-9" />)}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                </div>
            )}
        </QueryView>
    );
}

function Payments({ group, onPay }: { group: Group; onPay: () => void }) {
    const user = useUser();
    const settlements = useSettlements(group.id);
    return (
        <QueryView query={settlements} data={settlements.items}>
            {(items) => items.length === 0 ? (
                <EmptyState icon={HandCoins} title="No payments yet" description="When you pay someone back, record it here so the balances stay right.">
                    {group.members.length > 1 && group.status === 'ACTIVE' && <Button onClick={onPay}>Record a payment</Button>}
                </EmptyState>
            ) : (
                <>
                    <SectionTitle action={group.status === 'ACTIVE' && <Button variant="outline" size="sm" onClick={onPay}>Record a payment</Button>}>Payments in this group</SectionTitle>
                    <ul className={LIST}>
                        {items.map((s) => (
                            <SettlementRow key={s.id} settlement={s}>
                                {s.status === 'PENDING' && s.payee.user.id === user.id && <SettlementActions settlement={s} />}
                            </SettlementRow>
                        ))}
                    </ul>
                    <LoadMore list={settlements} />
                </>
            )}
        </QueryView>
    );
}
