# Never show a stale QR code

When an update fails, a component removes the old QR code before it reports the error. Keeping the
last good output is common in UI code, but someone could scan the old code and reach the wrong
destination. An empty space is safer.

Each framework needs different code for this, because some evaluate changed values before the effect
that would clear the output. #113, #114, and #115 fixed such cases. The extra error handling in the
adapters is deliberate.
