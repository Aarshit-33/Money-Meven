import { PersonAvatar } from '@/components/person-avatar';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { DEMO_ACCOUNTS } from '@/lib/demo-accounts';

type DemoAccount = (typeof DEMO_ACCOUNTS)[number];

/** Lets a visitor choose whose sample account to open. */
export function DemoAccountPicker({ selected, onPick }: { selected: DemoAccount; onPick: (account: DemoAccount) => void }) {
    return (
        <section className="mb-6 rounded-xl bg-accent/60 p-3" aria-label="Demo accounts">
            <ToggleGroup
                type="single"
                variant="outline"
                value={selected.email}
                // Clicking the chosen person again sends an empty value, which matches nobody and changes nothing.
                onValueChange={(value) => {
                    const account = DEMO_ACCOUNTS.find(({ email }) => email === value);
                    if (account) onPick(account);
                }}
                aria-label="Choose a person"
                className="grid w-full grid-cols-2"
            >
                {DEMO_ACCOUNTS.map(({ email, name }) => (
                    <ToggleGroupItem
                        key={email}
                        value={email}
                        className="h-14 pointer-fine:h-14 justify-start gap-2.5 bg-card px-2 text-base data-[state=on]:border-primary data-[state=on]:bg-card data-[state=on]:ring-1 data-[state=on]:ring-primary"
                    >
                        <PersonAvatar person={{ id: email, name, username: name }} />
                        {name}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
            <p aria-live="polite" className="mt-3 min-h-10 px-1 text-sm">
                {selected.about}
            </p>
        </section>
    );
}
