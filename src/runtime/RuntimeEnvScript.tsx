import Script, { type ScriptProps } from 'next/script'

import { getRuntimeEnvScript } from './index'

export interface RuntimeEnvScriptProps {
  nonce?: string
  disableNextScript?: boolean
  nextScriptProps?: ScriptProps
}

export function RuntimeEnvScript({
  nonce,
  disableNextScript = false,
  nextScriptProps = { strategy: 'beforeInteractive' },
}: RuntimeEnvScriptProps) {
  const innerHTML = { __html: getRuntimeEnvScript() }

  if (disableNextScript) {
    return <script nonce={nonce} dangerouslySetInnerHTML={innerHTML} />
  }

  return (
    <Script
      {...nextScriptProps}
      nonce={nonce}
      dangerouslySetInnerHTML={innerHTML}
    />
  )
}
