/** Shared text helpers for the party reducers. */
export const fail = (message:string):never => { throw new Error(message); };
export const sanitizePartyText = (value:unknown) => {
 if(typeof value!=='string'||value.trim().length===0||value.length>160)fail('Enter 1–160 characters');
 if(/\b(?:fuck|shit|bitch|cunt|asshole)\b/i.test(value as string))fail('Please use family-friendly words');
 return (value as string).trim();
};
export const normalizePartyText = (value:string) => value.normalize('NFKC').toLocaleLowerCase('en').trim().replace(/[^\p{L}\p{N}\s]/gu,'').replace(/\s+/g,' ');
