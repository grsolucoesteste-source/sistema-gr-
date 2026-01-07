

import type { SecurityRuleContext } from "@/lib/types";

export class FirestorePermissionError extends Error {
    context: SecurityRuleContext;

    constructor(context: SecurityRuleContext) {
        let message = `Firestore Permission Denied: The ${context.operation} request on path '${context.path}' failed.`;
        
        if (process.env.NODE_ENV === 'development') {
            const requestDataSnippet = context.requestResourceData 
                ? ` with data: ${JSON.stringify(context.requestResourceData, null, 2)}` 
                : '';
            message += requestDataSnippet;
        }

        super(message);
        this.name = 'FirestorePermissionError';
        this.context = context;
        Object.setPrototypeOf(this, FirestorePermissionError.prototype);
    }
}
