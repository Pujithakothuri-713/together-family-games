export default function Picture({ src, alt, className = '' }) {
  return <img className={`picture ${className}`.trim()} src={src} alt={alt} />
}
