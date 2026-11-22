import { useState, useMemo } from 'react'
import { ChevronRight, HelpCircle } from 'lucide-react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

import { CATEGORIAS_SUPORTE as categories, type FAQ } from '../constants/faqs-suporte'

const SupportPage = () => {
  const [searchQuery] = useState('')
  const [selectedFAQ, setSelectedFAQ] = useState<FAQ | null>(null)

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return categories
    const query = searchQuery.toLowerCase()
    return categories
      .map((cat) => ({
        ...cat,
        faqs: cat.faqs.filter(
          (faq) =>
            faq.question.toLowerCase().includes(query) ||
            faq.answer.toLowerCase().includes(query),
        ),
      }))
      .filter((cat) => cat.faqs.length > 0)
  }, [searchQuery])

  return (
    <div className="min-h-dvh bg-background">
      {/* Content */}
      <section className="pt-32 pb-24">
        {/*
          A Central de Ajuda não tem título visível no desenho aprovado. Este H1
          fica só para leitores de tela e buscadores (`sr-only` é absoluto e
          recortado: não ocupa espaço nem muda o layout) e descreve exatamente
          o que a página é.
        */}
        <h1 className="sr-only">Central de Ajuda da Vincis</h1>
        <div className="max-w-6xl mx-auto px-gutter">
          <div className="grid md:grid-cols-5 gap-8">
            {/* Left — Categories as accordions with questions inside */}
            <div className="md:col-span-2">
              {filteredCategories.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-muted-foreground/70 text-lg">
                    Nenhum resultado encontrado.
                  </p>
                  <p className="text-muted-foreground/50 text-sm mt-2">
                    Tente usar outras palavras-chave.
                  </p>
                </div>
              ) : (
                <Accordion
                  type="single"
                  collapsible
                  defaultValue={filteredCategories[0]?.name}
                  className="space-y-3"
                >
                  {filteredCategories.map((cat) => (
                    <AccordionItem
                      key={cat.name}
                      value={cat.name}
                      className="border border-border rounded-xl overflow-hidden data-[state=open]:border-primary/30 transition-colors duration-300"
                    >
                      <AccordionTrigger className="px-5 py-4 text-base font-semibold hover:no-underline hover:text-primary">
                        {cat.name}
                      </AccordionTrigger>
                      <AccordionContent className="px-2 pb-3">
                        <ul className="space-y-1">
                          {cat.faqs.map((faq, idx) => (
                            <li key={idx}>
                              <button
                                onClick={() => setSelectedFAQ(faq)}
                                className={`w-full text-left px-4 py-3 rounded-lg text-sm transition-all duration-200 ${
                                  selectedFAQ?.question === faq.question
                                    ? 'bg-primary/10 text-primary font-semibold'
                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                }`}
                              >
                                {faq.question}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              )}
            </div>

            {/* Right — Answer Panel (desktop) */}
            <div className="hidden md:block md:col-span-3">
              <div className="sticky top-28 bg-card border border-border rounded-2xl p-8 min-h-[300px] transition-all duration-300">
                {selectedFAQ ? (
                  <div key={selectedFAQ.question} className="animate-fade-in">
                    <div className="flex items-start gap-3 mb-6">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <ChevronRight className="h-4 w-4 text-primary" />
                      </div>
                      <h3 className="text-lg font-semibold text-foreground">
                        {selectedFAQ.question}
                      </h3>
                    </div>
                    <p className="text-muted-foreground leading-relaxed text-base pl-11">
                      {selectedFAQ.answer}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center py-12">
                    <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                      <HelpCircle className="h-7 w-7 text-primary/50" />
                    </div>
                    <p className="text-muted-foreground/60 font-medium">
                      Selecione uma pergunta ao lado
                    </p>
                    <p className="text-muted-foreground/40 text-sm mt-1">
                      A resposta aparecerá aqui
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile — show answer below question when selected */}
            {selectedFAQ && (
              <div className="md:hidden col-span-full bg-card border border-primary/20 rounded-2xl p-6 animate-fade-in">
                <h3 className="text-base font-semibold text-foreground mb-3">
                  {selectedFAQ.question}
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {selectedFAQ.answer}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

export default SupportPage
