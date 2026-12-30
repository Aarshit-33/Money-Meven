/**
 * The shared sample accounts, shown on the demo screen.
 * The server creates them (server/src/demo). A test checks that each one can log in.
 */
export const DEMO_PASSWORD = 'demo-money';

export const DEMO_ACCOUNTS = [
    { name: 'Rahul', email: 'rahul@example.com', about: "Shares a flat and paid for the Goa flights. A friend's payment is waiting for approval." },
    { name: 'Priya', email: 'priya@example.com', about: 'Pays the rent for the flat each month and collects the shares from the others.' },
    { name: 'Aman', email: 'aman@example.com', about: 'Still owes money for the Goa trip and has just sent two payments.' },
    { name: 'Sneha', email: 'sneha@example.com', about: 'Runs the Goa trip group. Two friends say they paid back their share.' },
];
