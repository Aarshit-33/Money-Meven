import axios from 'axios';

export interface ErrorInfo {
    title: string;
    message: string;
    /** False when trying the same thing again can't help. */
    canRetry: boolean;
}

/** Validation messages that name internal fields mean nothing to the user. */
const TECHNICAL = /\b\w+Id\b|\bsplits\b|\bproperty\b|\bdecimal places\b|\bmust be a (string|number)\b|\bvalid enum\b/;

function serverMessage(data: unknown): string | null {
    const message = (data as { message?: unknown } | null)?.message;
    // The server sends a list when more than one field is wrong.
    const text = Array.isArray(message) ? message.join('. ') : message;
    return typeof text === 'string' && text && !TECHNICAL.test(text) ? text : null;
}

/** Turns any failed request into words the user can act on. */
export function describeError(error: unknown): ErrorInfo {
    if (!axios.isAxiosError(error)) {
        return { title: 'Something went wrong', message: 'Please try again.', canRetry: true };
    }
    if (!error.response) {
        return navigator.onLine
            ? { title: "Can't reach Money Maven", message: 'The server took too long or is not available. Please try again in a moment.', canRetry: true }
            : { title: "You're offline", message: 'Check your internet connection and try again.', canRetry: true };
    }

    const message = serverMessage(error.response.data);
    switch (error.response.status) {
        case 400:
            return { title: "Something isn't right", message: message ?? 'Some details are not valid. Check them and try again.', canRetry: false };
        case 401:
            return { title: 'Please sign in', message: message ?? 'Your session has ended. Sign in again to continue.', canRetry: false };
        case 403:
            return {
                title: 'No access',
                message: message && !message.startsWith('Access denied') ? message : "You don't have access to this.",
                canRetry: false,
            };
        case 404:
            return { title: 'Not found', message: message ?? 'It may have been deleted.', canRetry: false };
        case 409:
            return { title: 'Already changed', message: message ?? 'This was changed in the meantime. Check it and try again.', canRetry: false };
        case 429:
            return { title: 'Too many attempts', message: 'Please wait a minute and try again.', canRetry: true };
        default:
            return { title: 'Something went wrong', message: 'The problem is on our side. Please try again in a moment.', canRetry: true };
    }
}

/** The message under a form that could not be saved. */
export function saveErrorMessage(error: unknown): string {
    // No answer doesn't mean it wasn't saved. Say so, or the user pays twice.
    if (axios.isAxiosError(error) && !error.response && navigator.onLine) {
        return "We couldn't confirm that this was saved. Check your list before you try again.";
    }
    return describeError(error).message;
}
