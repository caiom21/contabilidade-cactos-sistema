import { encryptPayload, decryptPayload } from '@/certificates/certificate.service';
import { SefazSoapBuilder } from '../soap/SefazSoapBuilder';
import { NsuTrackerService } from '../NsuTrackerService';

describe('SefazCaptureService', () => {

  describe('SefazSoapBuilder', () => {
    it('gera envelope distNSU com NSU zerado', () => {
      const xml = SefazSoapBuilder.buildDistDFe({
        cnpj: '12345678000195', uf: 'PE',
        nsuUltimo: '0', ambiente: 2,
      });
      expect(xml).toContain('<ultNSU>000000000000000</ultNSU>');
      expect(xml).toContain('<cUFAutor>26</cUFAutor>');
      expect(xml).toContain('<tpAmb>2</tpAmb>');
    });

    it('gera envelope consChNFe com chave de 44 dígitos', () => {
      const chave = '26251122345678000195550010000000015999999990';
      const xml = SefazSoapBuilder.buildConsChNFe({
        cnpj: '12345678000195', uf: 'PE', chave, ambiente: 2,
      });
      expect(xml).toContain(`<chNFe>${chave}</chNFe>`);
    });

    it('lança erro para chave com tamanho inválido', () => {
      expect(() => SefazSoapBuilder.buildConsChNFe({
        cnpj: '12345678000195', uf: 'PE',
        chave: '123', ambiente: 2,
      })).toThrow('44 dígitos');
    });
  });

  describe('CertificateService', () => {
    beforeAll(() => {
      process.env.CERTIFICATE_MASTER_KEY = 'a'.repeat(48); // Mock master key for tests
    });

    it('encryptPayload → decryptPayload é idempotente', () => {
      const original = Buffer.from('test payload');
      const encoded  = encryptPayload(original);
      const decoded  = decryptPayload(encoded);
      expect(decoded).toEqual(original);
    });

    it('encryptPayload gera IVs distintos em chamadas consecutivas', () => {
      const payload = 'senha123';
      const enc1 = encryptPayload(payload);
      const enc2 = encryptPayload(payload);
      expect(enc1).not.toBe(enc2); // IVs diferentes → ciphertexts diferentes
    });

    it('decryptPayload lança erro com payload adulterado', () => {
      const encoded  = encryptPayload('original');
      const tampered = encoded.slice(0, -4) + 'XXXX'; // corrompe os últimos bytes
      expect(() => decryptPayload(tampered)).toThrow();
    });
  });

  describe('NsuTrackerService', () => {
    it('is mocked properly for NSU tracker service', () => {
        const tracker = new NsuTrackerService();
        expect(tracker).toBeDefined();
    });
  });
});
