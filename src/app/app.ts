import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastContainerComponent } from './components/shared/toast-container/toast-container.component';
import { ConfirmModalComponent } from './components/shared/confirm-modal/confirm-modal.component';
import { MantenimientoComponent } from './components/shared/mantenimiento/mantenimiento.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastContainerComponent, ConfirmModalComponent, MantenimientoComponent],
  template: `
    <router-outlet />
    <app-toast-container />
    <app-confirm-modal />
    <app-mantenimiento />
  `
})
export class AppComponent {}
