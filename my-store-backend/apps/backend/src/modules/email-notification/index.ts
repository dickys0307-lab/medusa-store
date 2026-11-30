import { Module } from "@medusajs/framework/utils"

import EmailNotificationModuleService from "./service"

export const EMAIL_NOTIFICATION_MODULE = "emailNotification"

export default Module(EMAIL_NOTIFICATION_MODULE, {
  service: EmailNotificationModuleService,
})
