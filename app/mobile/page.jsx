export const metadata = { title: 'Forma · Mobile preview' }

export default function MobilePreview() {
  return (
    <main
      style={{
        height: '100dvh',
        display: 'grid',
        placeItems: 'center',
        background: '#e5dfd6',
        overflow: 'hidden',
      }}
    >
      <iframe
        title="Forma mobile studio"
        src="/studio.html"
        style={{
          width: 'min(390px, 100vw)',
          height: 'min(844px, 100dvh)',
          border: 0,
          borderRadius: 'min(22px, 3vw)',
          boxShadow: '0 8px 45px #41352321',
        }}
      />
    </main>
  )
}
