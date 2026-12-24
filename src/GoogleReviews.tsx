import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import './google-reviews.css';

type Review = { name: string; rating: number; quote: string };

const reviews: Review[] = [
  {
    name: 'Pedro Manoel', rating: 5,
    quote: 'A melhor barbearia Da Região metropolitana ótimo atendimento tudo maravilhoso tudo do meu agrado posso Garantir Que você não vai se arrepender 👏👏👏👏'
  },
  {
    name: 'Maria Fernanda Tavares', rating: 5,
    quote: 'Espaço organizado e serviço muito bom!'
  },
  {
    name: 'Yuri Meireles', rating: 5,
    quote: 'Atendimentos excelente, sou cliente a mais de 4 anos, recomendo demais.'
  },
  {
    name: 'Clelia Franco', rating: 5,
    quote: 'Excelente espaço, moderno, jovem e despojado. Atualizado nas tendências para atender todos os estilos para compor a estética capilar e facial!! E as crianças também são atendidas para o corte de cabelo!! 😃'
  },
  {
    name: 'Gustavo Sérgio', rating: 5,
    quote: 'Corto o cabelo aqui há anos e não troco por outra barbearia. Jonas é muito caprichoso, entende exatamente o corte que eu quero e o atendimento é sempre na hora marcada. ambiente top e preço bom. Recomendo demais!'
  }
];
const googleProfile = 'https://www.google.com/maps/search/?api=1&query=TFBarber+Truck+Recife+Rua+Belmiro+Correia+42';

function ReviewCarousel({ items }: { items: Review[] }) {
  const track = useRef<HTMLUListElement>(null);
  const drag = useRef<{
    pointer: number; x: number; y: number; scroll: number; slide: number; horizontal: boolean;
  } | null>(null);
  const [active, setActive] = useState(0);

  function currentSlide() {
    const element = track.current;
    return element?.clientWidth ? Math.round(element.scrollLeft / element.clientWidth) : 0;
  }

  function show(index: number) {
    const slide = Math.max(0, Math.min(index, items.length - 1));
    const element = track.current;
    if (element) element.scrollTo({ left: slide * element.clientWidth });
  }

  function startDrag(event: PointerEvent<HTMLUListElement>) {
    if (!event.isPrimary || event.button !== 0 || items.length < 2) return;
    const element = event.currentTarget;
    drag.current = {
      pointer: event.pointerId, x: event.clientX, y: event.clientY,
      scroll: element.scrollLeft, slide: currentSlide(), horizontal: false,
    };
    element.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLUListElement>) {
    const gesture = drag.current;
    if (gesture?.pointer !== event.pointerId) return;
    const element = event.currentTarget;
    const offset = event.clientX - gesture.x;
    if (!gesture.horizontal) {
      const vertical = Math.abs(event.clientY - gesture.y);
      if (vertical > 8 && vertical >= Math.abs(offset)) {
        drag.current = null;
        return;
      }
      if (Math.abs(offset) < 8) return;
      gesture.horizontal = true;
      element.dataset.dragging = 'true';
    }
    const next = gesture.scroll - offset;
    const bounded = Math.max(0, Math.min(element.scrollWidth - element.clientWidth, next));
    const excess = bounded - next;
    const stretch = 56 * excess / (Math.abs(excess) + 135);
    element.scrollLeft = bounded;
    element.style.setProperty('--review-stretch', stretch + 'px');
  }

  function stopDrag(event: PointerEvent<HTMLUListElement>) {
    const gesture = drag.current;
    if (gesture?.pointer !== event.pointerId) return;
    const element = event.currentTarget;
    const slide = currentSlide();
    const travelled = element.scrollLeft - gesture.scroll;
    drag.current = null;
    if (!gesture.horizontal) return;
    delete element.dataset.dragging;
    element.style.removeProperty('--review-stretch');
    const step = event.type === 'pointerup' && slide === gesture.slide && Math.abs(travelled) >= 40
      ? Math.sign(travelled) : 0;
    show(slide + step);
  }

  function navigate(event: KeyboardEvent<HTMLUListElement>) {
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!direction) return;
    event.preventDefault();
    show(currentSlide() + direction);
  }

  return (
    <div className="review-carousel" aria-label="Carrossel de avaliações" aria-roledescription="carrossel" role="region">
      <ul
        className="review-track"
        ref={track}
        tabIndex={0}
        aria-label="Avaliações dos clientes"
        onScroll={() => setActive(currentSlide())}
        onKeyDown={navigate}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        onLostPointerCapture={stopDrag}
      >
        {items.map(({ name, rating, quote }, index) => (
          <li className="review-slide" key={index}>
            <figure>
              <div className="review-stars" role="img" aria-label={rating + ' de 5 estrelas'}>
                <span aria-hidden="true">{'★'.repeat(rating)}{'☆'.repeat(5 - rating)}</span>
              </div>
              <blockquote>{quote}</blockquote>
              <figcaption>{name} <span>· Google</span></figcaption>
            </figure>
          </li>
        ))}
      </ul>
      {items.length > 1 && (
        <div className="review-pagination" aria-label="Selecionar avaliação">
          <button type="button" className="review-arrow" aria-label="Avaliação anterior" disabled={active === 0}
            onClick={() => show(currentSlide() - 1)}>‹</button>
          {items.map((_, index) => (
            <button
              type="button"
              key={index}
              aria-label={'Ver avaliação ' + (index + 1)}
              aria-current={active === index ? 'true' : undefined}
              onClick={() => show(index)}
            />
          ))}
          <button type="button" className="review-arrow" aria-label="Próxima avaliação" disabled={active === items.length - 1}
            onClick={() => show(currentSlide() + 1)}>›</button>
        </div>
      )}
    </div>
  );
}

export function GoogleReviews() {
  return (
    <section className="google-reviews" aria-labelledby="review-heading">
      <div className="wrap">
        <header className="review-heading">
          <h2 id="review-heading">Avaliações no Google</h2>
          <p><span aria-hidden="true">★</span> <strong>4,9 de 5</strong> no Google Maps</p>
        </header>
        <ReviewCarousel items={reviews} />
        <a className="action" href={googleProfile} target="_blank" rel="noopener noreferrer">
          Nos avalie no Google <span aria-hidden="true">↗</span>
        </a>
      </div>
    </section>
  );
}
