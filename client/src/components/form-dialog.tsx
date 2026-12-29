import type { FormEventHandler, ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FieldGroup } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { describeError, saveErrorMessage } from '@/lib/errors';

/** With `saves`, a request without an answer warns that it may have been saved anyway. */
export function FormError({ error, saves = true }: { error: unknown; saves?: boolean }) {
    if (!error) return null;
    return (
        <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{saves ? saveErrorMessage(error) : describeError(error).message}</AlertDescription>
        </Alert>
    );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
    return (
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending && <Spinner />}
            {children}
        </Button>
    );
}

interface FormDialogProps {
    title: string;
    description?: string;
    onClose: () => void;
    onSubmit: FormEventHandler;
    submitLabel: string;
    pending: boolean;
    error: unknown;
    /** True when something was typed. Then a tap outside doesn't throw it away. */
    dirty?: boolean;
    children: ReactNode;
}

/** A form that slides up from the bottom on a phone and opens in the middle on a computer. */
export function FormDialog({ title, description, onClose, onSubmit, submitLabel, pending, error, dirty, children }: FormDialogProps) {
    return (
        <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
            <DialogContent
                onInteractOutside={(event) => dirty && event.preventDefault()}
                {...(description ? {} : { 'aria-describedby': undefined })}
            >
                <DialogHeader className="pr-10 text-left">
                    <DialogTitle>{title}</DialogTitle>
                    {description && <DialogDescription>{description}</DialogDescription>}
                </DialogHeader>
                <form onSubmit={onSubmit} noValidate>
                    <FieldGroup>
                        {children}
                        <FormError error={error} />
                        <SubmitButton pending={pending}>{submitLabel}</SubmitButton>
                    </FieldGroup>
                </form>
            </DialogContent>
        </Dialog>
    );
}
