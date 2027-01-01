import { runInNewContext } from 'vm';
import { getRscStartScript } from 'Router/_Builder/_Bootstrap/html/_startScript/rsc';
import { getDefaultStartScript } from 'Router/_Builder/_Bootstrap/html/_startScript/default';
import { callStartScriptIfReady } from 'Router/_Builder/_Bootstrap/DataAggregators/startScriptCaller';

interface IWindowMock {
    readyToStartScript?: boolean;
    startScript?: () => void;
}

/** Выполняет стартовый скрипт, не вызывая window.startScript вручную. */
function runStartScript(script: string, windowMock: IWindowMock): jest.Mock {
    const requireMock = jest.fn();
    runInNewContext(script.replace(/<\/?script\b[^>]*>/g, ''), {
        window: windowMock,
        document: { querySelector: () => null, addEventListener: jest.fn() },
        require: requireMock,
    });
    return requireMock;
}

/** Выполняет стартовый скрипт до запроса модулей у загрузчика. */
function getRequestedModules(script: string): string[] | undefined {
    const requireMock = jest.fn();
    const windowMock = { startScript: undefined as undefined | (() => void) };
    runInNewContext(script.replace(/<\/?script\b[^>]*>/g, ''), {
        window: windowMock,
        document: { querySelector: () => null, addEventListener: jest.fn() },
        require: requireMock,
    });
    windowMock.startScript?.();
    return requireMock.mock.calls[0]?.[0];
}

describe('стартовые зависимости RSC', () => {
    test('страница без клиентских зависимостей не запускает загрузку JS', () => {
        expect(getRequestedModules(getRscStartScript([]))).toBeUndefined();
        expect(getRequestedModules(getRscStartScript(undefined))).toBeUndefined();
    });

    test('React-остров запускается без общего Wasaby-старта и SPA-роутера', () => {
        expect(getRequestedModules(getRscStartScript(['App/Island']))).toEqual([
            'react-dom/client',
            'UICore/_rsc/client/rsc-client',
            'Env/Constants',
            'WasabyLoader/ModulesLoader',
            'App/Island',
        ]);
    });

    test('сохраняет зависимости островов и не дублирует стартовые модули', () => {
        expect(
            getRequestedModules(
                getRscStartScript([
                    'App/Island',
                    'UI/Start',
                    'Router/router',
                    'react-dom/client',
                    'UICore/_rsc/client/rsc-client',
                    'Env/Constants',
                    'WasabyLoader/ModulesLoader',
                ])
            )
        ).toEqual([
            'react-dom/client',
            'UICore/_rsc/client/rsc-client',
            'Env/Constants',
            'WasabyLoader/ModulesLoader',
            'App/Island',
            'UI/Start',
            'Router/router',
        ]);
    });

    test('обычный запуск не подключает SPA-роутер, если его нет в статических зависимостях', () => {
        expect(
            getRequestedModules(getDefaultStartScript(['App', 'UI/Start', 'Env/Constants'], true))
        ).toEqual(['Env/Constants', 'UI/Start', 'WasabyLoader/ModulesLoader', 'App']);
    });

    test('оставляет SPA-роутер, если он явно добавлен в зависимости страницы', () => {
        expect(getRequestedModules(getDefaultStartScript(['App', 'Router/router'], true))).toEqual([
            'Env/Constants',
            'UI/Start',
            'WasabyLoader/ModulesLoader',
            'App',
            'Router/router',
        ]);
    });

    test('стартует сам, если ресурсы загрузились раньше стартового скрипта', () => {
        for (const script of [
            getDefaultStartScript(['App'], true),
            getRscStartScript(['App/Island']),
        ]) {
            const requireMock = runStartScript(script, {
                readyToStartScript: true,
                startScript: undefined,
            });

            expect(requireMock).toHaveBeenCalled();
        }
    });

    test('не стартует, пока ресурсы не загрузились', () => {
        for (const script of [
            getDefaultStartScript(['App'], true),
            getRscStartScript(['App/Island']),
        ]) {
            const requireMock = runStartScript(script, {
                readyToStartScript: false,
                startScript: undefined,
            });

            expect(requireMock).not.toHaveBeenCalled();
        }
    });

    test('не падает, если стартовый скрипт уже удалил себя из window', () => {
        expect(() => {
            runInNewContext(callStartScriptIfReady, {
                window: { readyToStartScript: true, startScript: undefined },
            });
        }).not.toThrow();
    });
});
