import type { UseMutationResult } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FormError } from '@/components/form-dialog';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

interface ConfirmationDialogProps<T, R> {
    title: string;
    message: string;
    confirmText: string;
    successMessage: string | ((result: R) => string);
    mutation: UseMutationResult<R, Error, T>;
    variables: T;
    onClose: () => void;
    onDone?: (result: R) => void;
}

/** Asks first, and stays open with the reason if it doesn't work. */
export default function ConfirmationDialog<T, R>({ title, message, confirmText, successMessage, mutation, variables, onClose, onDone }: ConfirmationDialogProps<T, R>) {
    const close = () => {
        mutation.reset();
        onClose();
    };
    const confirm = () => mutation.mutate(variables, {
        onSuccess: (result) => {
            toast.success(typeof successMessage === 'string' ? successMessage : successMessage(result));
            close();
            onDone?.(result);
        },
    });

    return (
        <AlertDialog open onOpenChange={(open) => !open && !mutation.isPending && close()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{message}</AlertDialogDescription>
                </AlertDialogHeader>
                <FormError error={mutation.error} />
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={mutation.isPending}>Cancel</AlertDialogCancel>
                    <Button variant="destructive" onClick={confirm} disabled={mutation.isPending}>
                        {mutation.isPending && <Spinner />}
                        {confirmText}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
