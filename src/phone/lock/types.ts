export type LockNotification = {
  id: string
  title: string
  body: string
  /** App opened when the notification is tapped. */
  appId?: string
  /** Optional sub-route inside the target app. */
  route?: string
}
