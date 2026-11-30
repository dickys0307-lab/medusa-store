import { MedusaService } from "@medusajs/framework/utils"

import { CustomerMembership, CustomerVoucher, MembershipPlan } from "./models"

class MembershipModuleService extends MedusaService({
  MembershipPlan,
  CustomerMembership,
  CustomerVoucher,
}) {}

export default MembershipModuleService
