import { expect, it, describe, jest, beforeEach } from '@jest/globals';

// Define mocks before requiring the class
const mockSave = jest.fn().mockResolvedValue(new Uint8Array([1, 2, 3]));
const mockAddPage = jest.fn().mockReturnValue({
  drawRectangle: jest.fn(),
  drawText: jest.fn(),
  drawLine: jest.fn(),
});

// Mock font object with widthOfTextAtSize
const mockFont = {
  widthOfTextAtSize: jest.fn().mockReturnValue(100),
};

const mockEmbedFont = jest.fn().mockResolvedValue(mockFont);
const mockCreate = jest.fn().mockReturnValue({
  embedFont: mockEmbedFont,
  addPage: mockAddPage,
  save: mockSave,
});

jest.mock('pdf-lib', () => ({
  PDFDocument: {
    create: mockCreate,
  },
  PageSizes: {
    A4: [595.28, 841.89],
  },
  rgb: jest.fn(),
  StandardFonts: {
    Helvetica: 'Helvetica',
    HelveticaBold: 'Helvetica-Bold',
  },
}));

const { ContestationPdfComposer } = require('@/lib/pdf/ContestationPdfComposer');

describe('ContestationPdfComposer', () => {
  let composer: any;

  beforeEach(() => {
    jest.clearAllMocks();
    composer = new ContestationPdfComposer();
  });

  const mockDrafts = [
    {
      id: '1',
      documentId: 'doc1',
      clientId: 'client1',
      icmsDestacado: 10000n,
      icmsCorreto: 8000n,
      divergencia: 2000n,
      fundamentoLegal: 'Art. 123',
      textoRascunho: 'Contestação teste',
      createdAt: new Date(),
      document: {
        fileName: 'NF 001.pdf',
        nfeAccessKey: '123456789',
        extraMetadata: {
          emitente_nome: 'Fornecedor A',
          emitente_cnpj: '11.111.111/0001-11'
        }
      }
    }
  ];

  it('deve compor um PDF em memória e retornar um Uint8Array', async () => {
    const result = await composer.compose(mockDrafts, 'Cliente Teste');
    
    expect(result).toBeInstanceOf(Uint8Array);
    expect(mockCreate).toHaveBeenCalled();
    expect(mockSave).toHaveBeenCalled();
  });

  it('deve adicionar páginas para a capa e para cada rascunho', async () => {
    const manyDrafts = [
      ...mockDrafts, 
      { ...mockDrafts[0], id: '2', divergencia: 3000n }
    ];
    await composer.compose(manyDrafts, 'Cliente Teste');
    
    // 1 capa + 2 rascunhos = 3 páginas
    expect(mockAddPage).toHaveBeenCalledTimes(3);
  });
});
