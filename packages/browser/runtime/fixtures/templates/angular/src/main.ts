import {ErrorHandler, provideZonelessChangeDetection} from '@angular/core';
import {bootstrapApplication} from '@angular/platform-browser';

import {App, QRCodeErrorHandler} from './app';

void bootstrapApplication(App, {
  providers: [
    provideZonelessChangeDetection(),
    {provide: ErrorHandler, useClass: QRCodeErrorHandler},
  ],
});
