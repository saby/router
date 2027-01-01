import * as UIDeps from 'UI/Deps';
import { logger } from 'Application/Env';
import { clearResponseWrapper, fakeRenderOptions } from 'RouterTest/ServerRouting/FakeRenderData';
import { PageRenderer, PartialPageRenderer } from 'Router/_Builder/_Bootstrap/PageRenderer';
import { PartialHtmlGenerator } from 'Router/_Builder/_Bootstrap/html/PartialHtmlGenerator';
import { HtmlGenerator } from 'Router/_Builder/_Bootstrap/html/HtmlGenerator';
import type {
    IRenderFullData,
    TStartScriptGenerator,
} from 'Router/_Builder/_Bootstrap/html/startScript';
import { DataAggregator } from 'Router/_Builder/_Bootstrap/DataAggregator';

/** Доступ к настройкам, которые PartialPageRenderer передаёт в HtmlGenerator */
interface IHtmlGeneratorState {
    isRSC: boolean;
    startScriptGenerator: TStartScriptGenerator;
}

jest.useFakeTimers();

const fakeRenderData = {
    application: '',
    pageId: undefined,
    ...fakeRenderOptions,
};

describe('Router/_Builder/_Bootstrap/PageRenderer:PartialPageRenderer', () => {
    let pageRenderer: PartialPageRenderer;
    let renderStartSpy: jest.SpyInstance;
    let renderSpy: jest.SpyInstance;
    let renderEndSpy: jest.SpyInstance;
    beforeEach(() => {
        jest.spyOn(logger, 'info').mockImplementation();
        jest.spyOn(UIDeps, 'collectDependencies').mockReturnValue({
            scripts: new Set(),
            links: new Set(),
        });
        pageRenderer = new PartialPageRenderer(undefined, undefined, fakeRenderOptions);
        renderStartSpy = jest
            .spyOn(PartialHtmlGenerator.prototype, 'renderStart')
            .mockReturnValue('renderStart');
        renderSpy = jest.spyOn(PartialHtmlGenerator.prototype, 'render').mockReturnValue('render');
        renderEndSpy = jest
            .spyOn(PartialHtmlGenerator.prototype, 'renderEnd')
            .mockReturnValue('renderEnd');
    });

    afterEach(() => {
        jest.restoreAllMocks();
        clearResponseWrapper();
    });

    test('первый вызов renderPartial', () => {
        pageRenderer.renderPartial();

        expect(renderStartSpy).toHaveBeenCalledTimes(1);
        expect(renderSpy).not.toHaveBeenCalled();
        expect(renderEndSpy).not.toHaveBeenCalled();
    });

    test('два вызова renderPartial', () => {
        pageRenderer.renderPartial();
        pageRenderer.renderPartial();

        expect(renderStartSpy).toHaveBeenCalledTimes(1);
        expect(renderSpy).toHaveBeenCalledTimes(1);
        expect(renderEndSpy).not.toHaveBeenCalled();
    });

    test('вызов render после renderPartial', async () => {
        pageRenderer.renderPartial();
        pageRenderer.renderPartial();
        await pageRenderer.render('', fakeRenderData);

        expect(renderStartSpy).toHaveBeenCalledTimes(1);
        expect(renderSpy).toHaveBeenCalledTimes(1);
        expect(renderEndSpy).toHaveBeenCalledTimes(1);
    });

    test('вызов только render, без renderPartial', async () => {
        const _renderSpy = jest.spyOn(PageRenderer.prototype, 'render').mockImplementation();

        await pageRenderer.render('', fakeRenderData);

        expect(renderStartSpy).not.toHaveBeenCalled();
        expect(renderSpy).not.toHaveBeenCalled();
        expect(renderEndSpy).not.toHaveBeenCalled();
        expect(_renderSpy).toHaveBeenCalledTimes(1);
    });

    test('render без renderPartial для RSC строит страницу в RSC-режиме', async () => {
        jest.spyOn(DataAggregator.prototype, 'getData').mockReturnValue({});
        const generators: IHtmlGeneratorState[] = [];
        jest.spyOn(HtmlGenerator.prototype, 'render').mockImplementation(function (
            this: HtmlGenerator
        ) {
            generators.push(this as unknown as IHtmlGeneratorState);
            return 'full page';
        });
        const rscRenderer = new PartialPageRenderer(
            new PartialHtmlGenerator(true),
            () => Promise.resolve('<div>controls</div>'),
            fakeRenderOptions
        );

        await expect(rscRenderer.render('App', fakeRenderData)).resolves.toBe('full page');

        const [generator] = generators;
        expect(generator.isRSC).toBe(true);
        const startScript = generator.startScriptGenerator({
            requiredModules: ['App/Island'],
        } as IRenderFullData);
        expect(startScript).toContain('hydrateRoot');
    });
});
